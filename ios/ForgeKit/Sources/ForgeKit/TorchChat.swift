import Foundation
import Supabase

// A conversation with Torch as the phone keeps it: the turns, what became of each card, and saved chats
// shared with the web (web/src/lib/torch-chat.ts, copilot-chats.ts, ember-thread.ts). Tested in EmberTests.swift.

/// Something Torch opened to answer you (web/src/lib/link-read.ts Glance): never more than was really read.
struct TorchRead: Hashable, Sendable { let kind: String, host: String, title: String, read: String, closed: String }

/// What happened to a card, as Torch hears it with your next message.
struct CardOutcome: Codable, Hashable, Sendable { var kind: String, label: String, state: String; var note: String? = nil; var then: String? = nil }
struct OfferedChoice: Codable, Hashable, Sendable { var options: [String]; var picked: String? = nil }

struct TorchTurn: Identifiable, Hashable, Sendable {
  let id = UUID()
  let user: Bool
  var raw: String
  var photos = 0
  var failed = false, stopped = false
  /// Torch carried on by itself after a tap, so there may be no words.
  var follow = false
  /// Set when the turn came from a saved chat: its cards as a record of what happened, never a live card.
  var saved: [CardOutcome] = []
  var choice: OfferedChoice?
  var savedNext: [String] = []

  var parsed: EmberLogic.Parsed { user ? .init(text: raw) : EmberLogic.read(raw) }
  static func == (a: Self, b: Self) -> Bool { a.id == b.id && a.raw == b.raw && a.failed == b.failed && a.stopped == b.stopped && a.choice == b.choice }
  func hash(into h: inout Hasher) { h.combine(id) }
}

struct TorchChatRow: Decodable, Identifiable, Hashable, Sendable { let id: String, title: String; let updatedAt: Date }

/// The jsonb of a saved chat, in the web's own keys.
struct SavedMsg: Codable, Hashable, Sendable {
  var role: String, content: String
  var outcomes: [CardOutcome]? = nil
  var choice: OfferedChoice? = nil
  var follow: Bool? = nil
  var next: [String]? = nil
}

enum TorchThread {
  static let maxHistory = 20

  static func outcomes(_ t: TorchTurn, _ done: [String: CardOutcome]) -> [CardOutcome] {
    Array((t.saved + t.parsed.cards.map { done[$0.id] ?? $0.outcome("open") }).prefix(6))
  }

  /// The chat so far as the route accepts it, cards and choices included.
  static func history(_ turns: [TorchTurn], _ done: [String: CardOutcome]) -> [[String: Any]] {
    turns.filter { !$0.failed && ($0.follow || !$0.parsed.text.isEmpty || !$0.parsed.cards.isEmpty) }.suffix(maxHistory).map { t in
      var row: [String: Any] = ["role": t.user ? "user" : "assistant", "content": String(t.parsed.text.prefix(6000))]
      if t.follow { row["follow"] = true }
      if !t.user {
        let cards = outcomes(t, done).map { c -> [String: Any] in
          var o: [String: Any] = ["kind": c.kind, "label": String(c.label.prefix(160)), "state": c.state]
          if let n = c.note, !n.isEmpty { o["note"] = String(n.prefix(160)) }
          if let n = c.then, !n.isEmpty { o["then"] = String(n.prefix(120)) }
          return o
        }
        if !cards.isEmpty { row["cards"] = cards }
        if let c = t.choice { var o: [String: Any] = ["options": c.options]; if let p = c.picked { o["picked"] = p }; row["choice"] = o }
      }
      return row
    }
  }

  static func save(_ turns: [TorchTurn], _ done: [String: CardOutcome]) -> [SavedMsg] {
    turns.filter { !$0.failed && ($0.follow || !$0.parsed.text.isEmpty || !$0.parsed.cards.isEmpty) }.suffix(80).map { t in
      let p = t.parsed, cards = t.user ? [] : outcomes(t, done), next = p.next.isEmpty ? t.savedNext : p.next
      return SavedMsg(role: t.user ? "user" : "assistant", content: String((p.text.isEmpty && !t.follow ? "Here it is." : p.text).prefix(6000)), outcomes: cards.isEmpty ? nil : cards, choice: t.choice,
                      follow: t.follow ? true : nil, next: t.user || next.isEmpty ? nil : next)
    }
  }

  static func open(_ msgs: [SavedMsg]) -> [TorchTurn] {
    msgs.map { TorchTurn(user: $0.role == "user", raw: $0.content, follow: $0.follow ?? false, saved: $0.outcomes ?? [], choice: $0.choice, savedNext: $0.next ?? []) }
  }

  /// What a chat is called: its first question, cut at a word.
  static func title(_ first: String, max: Int = 60) -> String {
    let t = first.split(whereSeparator: \.isWhitespace).joined(separator: " ")
    if t.count <= max { return t.isEmpty ? "New chat" : t }
    let cut = t.prefix(max)
    let word = cut.lastIndex(of: " ").map { cut[..<$0] } ?? cut
    return word.trimmingCharacters(in: CharacterSet(charactersIn: " .,;:!?-")) + "…"
  }

  static let cardLabel = ["goal": "A goal", "memory": "Something to remember", "post": "A post", "milestone": "A result to verify", "signature": "An ask to sign", "join": "Joining a club", "club": "A new club", "follow": "A follow", "apply": "Proof to send", "event": "An event", "club_post": "A club post", "project": "A project", "review": "A review", "rsvp": "An RSVP", "message": "A message", "project_edit": "A project update", "teammate": "A teammate", "invite": "A club invite"]
}

extension API {
  static func torchChats(me: UUID) async -> [TorchChatRow] {
    (try? await supabase.from("copilot_chats").select("id, title, updated_at").eq("user_id", value: me).order("updated_at", ascending: false).limit(50).execute().value) ?? []
  }
  static func torchChat(_ id: String) async throws -> [SavedMsg] {
    struct Row: Decodable { let messages: [SavedMsg] }
    let rows: [Row] = try await supabase.from("copilot_chats").select("messages").eq("id", value: id).limit(1).execute().value
    return rows.first?.messages ?? []
  }
  /// Keeps the conversation after each answer; the chat's id (new on the first save). Nil when it couldn't.
  static func saveTorchChat(_ id: String?, _ msgs: [SavedMsg]) async -> String? {
    struct Up: Encodable { let messages: [SavedMsg] }
    struct New: Encodable { let title: String; let messages: [SavedMsg] }
    struct Made: Decodable { let id: String }
    if let id {
      let rows: [Made]? = try? await supabase.from("copilot_chats").update(Up(messages: msgs)).eq("id", value: id).select("id").execute().value
      if rows?.isEmpty == false { return id }
    }
    let first = msgs.first { $0.role == "user" && !$0.content.isEmpty }?.content ?? ""
    let made: Made? = try? await supabase.from("copilot_chats").insert(New(title: TorchThread.title(first), messages: msgs)).select("id").single().execute().value
    return made?.id
  }
  static func deleteTorchChat(_ id: String) async throws { try await supabase.from("copilot_chats").delete().eq("id", value: id).execute() }
}
