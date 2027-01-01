import Foundation
import Supabase

// Torch on iPhone (the code still says Ember and copilot; the name members see is Torch, docs/product.md): the same assistant as the web's /copilot, asked through the same route
// (web/src/app/api/copilot/route.ts) with the app's sign-in, so the rules, the tools, the daily
// limit and the Claude key all stay on the server. The answer streams as plain text with frames
// between Record Separators for "Searching clubs…" and for cards Ember prepared
// (web/src/lib/copilot-agent.ts frame/parseStream). The pure parts are tested in EmberTests.swift.

/// Something Torch prepared for the member to confirm (the web's Proposal), kept as its fields.
struct EmberCard: Identifiable, Hashable, Sendable {
  let id: String
  let kind: String
  let fields: [String: String]
  subscript(_ key: String) -> String { fields[key] ?? "" }

  /// What the card is, in a few words.
  var title: String {
    switch kind {
    case "post": "Post"
    case "club_post": "Post to \(self["club_name"])"
    case "milestone": "Ask \(self["club_name"]) to verify"
    case "signature": "Ask someone to sign"
    case "join": "Join \(self["club_name"])"
    case "follow": "Follow \(self["name"])"
    case "event": "Club event: \(self["title"])"
    case "project": "Add project: \(self["title"])"
    case "project_edit": "Update \(self["project_title"])"
    case "review": "\(self["verify"] == "false" ? "Decline" : "Verify") \(self["member"])'s milestone"
    case "rsvp": self["cancel"] == "true" ? "Cancel RSVP: \(self["title"])" : "RSVP: \(self["title"])"
    case "message": "Message \(self["name"])"
    case "invite": "Join \(self["club_name"])"
    case "apply": "\(self["title"]), \(self["company"])"
    case "goal": "Goal: \(self["title"])"
    case "teammate": "Add \(self["name"]) to \(self["project_title"])"
    default: "Torch's suggestion"
    }
  }

  /// The words the member checks before saying yes.
  var detail: String {
    switch kind {
    case "post", "club_post", "message": self["body"]
    case "milestone", "signature": [self["title"], self["evidence"]].filter { !$0.isEmpty }.joined(separator: "\n")
    case "follow": self["headline"]
    case "project": self["summary"]
    case "review": self["title"]
    case "rsvp": self["where"]
    case "event": self["description"]
    case "apply": self["note"]
    default: ""
    }
  }

  /// Cards the iPhone can carry out itself; the rest finish on the web (verifying, signatures and
  /// projects come to iPhone with the record).
  var native: Bool { ["post", "join", "follow", "rsvp", "message", "project", "milestone", "signature", "apply"].contains(kind) }

  /// The signed results that go with proof for an opening.
  var results: [String] { self["milestones"].split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty } }

  /// How this card is reported back to Torch: open, confirmed, dismissed or failed.
  func outcome(_ state: String, note: String = "") -> CardOutcome {
    let label = kind == "apply" ? title : [self["title"], self["body"], self["club_name"], self["project_title"], self["name"]].first { !$0.isEmpty } ?? ""
    return CardOutcome(kind: kind, label: String(label.prefix(80)), state: state, note: note.isEmpty ? nil : note, then: self["then"].isEmpty ? nil : self["then"])
  }

  var projectDraft: ProjectDraft {
    ProjectDraft(title: self["title"], summary: self["summary"], details: self["details"], link: self["link"],
                 completed: self["status"] == "completed", year: self["year"], isPrivate: true)
  }

  var milestoneDraft: MilestoneDraft {
    let relationship = self["relationship"]
    return MilestoneDraft(milestoneId: self["milestone_id"], projectId: self["project_id"], clubId: self["club_id"],
                          title: self["title"], detail: self["detail"], evidence: self["evidence"],
                          achievedOn: RecordLogic.date(self["achieved_on"]) ?? .now, showOnProfile: false,
                          byPerson: kind == "signature", signerEmail: self["email"],
                          relationship: Signers.relationships.contains { $0.id == relationship } ? relationship : "mentor")
  }

  /// Where a web-only card is finished.
  var webPath: String {
    switch kind {
    case "review": "/c/\(self["club_id"])/manage?tab=verify"
    case "event", "club_post", "join", "invite": "/c/\(self["club_id"])"
    default: "/projects"
    }
  }

  var confirmLabel: String {
    switch kind {
    case "project": "Review project"
    case "milestone", "signature": "Review result"
    case "post": "Post it"
    case "join": "Join"
    case "follow": "Follow"
    case "rsvp": self["cancel"] == "true" ? "Cancel RSVP" : "Save my spot"
    case "message": "Send"
    case "apply": "Send it"
    default: "Finish on the web"
    }
  }
}

/// One of the ways to start with Torch.
struct EmberAction: Identifiable, Hashable, Sendable {
  let id: String
  let label: String
  let text: String
  /// Set when the action only starts the sentence and the member finishes it.
  var finish: String?
}

enum EmberLogic {
  static let rs: Character = "\u{1E}"

  /// The web's TOOL_LABEL "doing" words, so a lookup shows the same line on both.
  static let toolLabel: [String: String] = [
    "search_clubs": "Searching clubs", "upcoming_events": "Checking upcoming events", "find_people": "Finding people",
    "my_profile": "Reading your profile", "my_record": "Reading your signed work", "whats_new": "Checking what's new",
    "propose_project_edit": "Drafting a project update", "club_overview": "Looking at your club", "propose_post": "Drafting a post",
    "propose_milestone": "Drafting a milestone", "propose_signature": "Drafting an ask to sign", "propose_join_club": "Preparing to join",
    "propose_follow": "Preparing a follow", "propose_event": "Drafting an event", "club_report": "Reading this week's club report",
    "verify_queue": "Checking the verification queue", "propose_club_post": "Drafting a club post", "propose_review": "Preparing a review",
    "github_repo": "Reading the GitHub repo", "github_user": "Looking at their GitHub", "propose_project": "Drafting a project",
    "find_opportunities": "Reading openings against your signed work", "record_questions": "Checking what people asked your record", "propose_apply": "Writing your note",
    "read_link": "Reading the page", "propose_rsvp": "Saving you a spot", "propose_message": "Drafting a message",
  ]

  static func doing(_ tool: String) -> String { toolLabel[tool] ?? "Looking things up" }

  /// The web's parseStream: text outside the separators, frames inside. A frame still arriving
  /// (half its JSON) is skipped until the rest comes.
  static func parse(_ raw: String) -> (text: String, tools: [String], cards: [EmberCard]) {
    var text = "", tools: [String] = [], cards: [EmberCard] = []
    for (i, part) in raw.split(separator: rs, omittingEmptySubsequences: false).enumerated() {
      if i % 2 == 0 { text += part; continue }
      guard let obj = (try? JSONSerialization.jsonObject(with: Data(part.utf8))) as? [String: Any] else { continue }
      if let tool = obj["tool"] as? String { tools.append(tool) }
      if let p = obj["proposal"] as? [String: Any], let card = card(p) { cards.append(card) }
    }
    return (text, tools, cards)
  }

  /// An answer as it's shown: the words, the lookups, what was opened, the cards, the answers offered as
  /// buttons, and the follow-ups from the <<next: a | b>> line, which never flashes on screen half-arrived.
  struct Parsed: Hashable, Sendable {
    var text = "", tools: [String] = [], cards: [EmberCard] = [], reads: [TorchRead] = [], choice: [String] = [], next: [String] = []
  }
  static func read(_ raw: String) -> Parsed {
    let base = parse(raw)
    var out = Parsed(tools: base.tools, cards: base.cards)
    (out.text, out.next) = splitNext(base.text)
    for (i, part) in raw.split(separator: rs, omittingEmptySubsequences: false).enumerated() where i % 2 == 1 {
      guard let obj = (try? JSONSerialization.jsonObject(with: Data(part.utf8))) as? [String: Any] else { continue }
      if let r = obj["read"] as? [String: Any], let title = r["title"] as? String {
        out.reads.append(.init(kind: r["kind"] as? String ?? "page", host: r["host"] as? String ?? "", title: title, read: r["read"] as? String ?? "", closed: r["closed"] as? String ?? ""))
      }
      if let c = obj["choice"] as? [String] { out.choice = c } else if let c = obj["choice"] as? [String: Any], let o = c["options"] as? [String] { out.choice = o }
    }
    return out
  }

  static func splitNext(_ raw: String) -> (String, [String]) {
    let trim = { (s: String) in s.trimmingCharacters(in: .whitespacesAndNewlines) }
    guard let at = raw.range(of: "<<", options: .backwards) else { return (trim(raw.hasSuffix("<") ? String(raw.dropLast()) : raw), []) }
    let rest = raw[at.upperBound...], close = rest.range(of: ">>")
    let inner = trim(String(close.map { rest[..<$0.lowerBound] } ?? rest))
    guard let close else { return (trim(String(raw[..<at.lowerBound])), []) }
    guard inner.lowercased().hasPrefix("next"), let colon = inner.firstIndex(of: ":") else { return (trim(raw), []) }
    let next = inner[inner.index(after: colon)...].split(separator: "|").map { trim(String($0)) }.filter { $0.count > 1 && $0.count <= 120 }.prefix(3)
    return (trim(String(raw[..<at.lowerBound]) + rest[close.upperBound...]), Array(next))
  }

  static func card(_ p: [String: Any]) -> EmberCard? {
    guard let kind = p["kind"] as? String else { return nil }
    var fields: [String: String] = [:]
    for (k, v) in p {
      switch v {
      case let s as String: fields[k] = s
      case let b as Bool: fields[k] = b ? "true" : "false"
      case let n as NSNumber: fields[k] = n.stringValue
      // An opening's proof comes as results with their names; the card sends their ids.
      case let a as [[String: Any]] where k == "results": fields["milestones"] = a.compactMap { $0["id"] as? String }.joined(separator: ", ")
      case let a as [Any]: fields[k] = a.compactMap { $0 as? String }.joined(separator: ", ")
      default: break
      }
    }
    return EmberCard(id: fields["id"] ?? UUID().uuidString, kind: kind, fields: fields)
  }

  /// What to start with. Each says what you get, and none sends anything by itself.
  static func starts(opening: String?) -> [EmberAction] {
    [
      .init(id: "result", label: "Add something I made", text: "Here's what I made: ", finish: "A link or a sentence is enough."),
      .init(id: "opening", label: opening.map { "Answer \($0)" } ?? "Find an opening I can answer", text: opening.map { "Send my proof to \($0)." } ?? "Which openings does my signed work answer? Prepare the best one."),
      .init(id: "sign", label: "Get something signed", text: "What should I get signed next, and who should I ask?"),
      .init(id: "resume", label: "Turn my record into résumé bullets", text: "Write résumé bullets from my signed work."),
    ]
  }

  static func greeting(_ first: String) -> String {
    let f = first.trimmingCharacters(in: .whitespaces)
    return f.isEmpty ? "What did you make?" : "What did you make, \(f)?"
  }

}

enum EmberError: LocalizedError {
  case server(String)
  var errorDescription: String? { if case .server(let m) = self { m } else { nil } }
}

extension API {
  /// Asks Torch and calls `onRaw` with everything received so far, as it streams.
  /// Returns how many questions are left today (the route's X-Copilot-Remaining), if it said.
  @discardableResult
  static func askEmber(_ input: String, history: [[String: Any]], media: [(type: String, path: String)] = [], follow: Bool = false, onRaw: @Sendable @escaping (String) async -> Void) async throws -> Int? {
    var req = URLRequest(url: Env.web("api/copilot"))
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue("Bearer \(try await supabase.auth.session.accessToken)", forHTTPHeaderField: "Authorization")
    // `choices`: this screen can show Torch's answers as buttons and what it opened.
    var body: [String: Any] = ["task": "ask", "input": String(input.prefix(4000)), "choices": true, "today": localDay()]
    if follow { body["follow"] = true }
    if !media.isEmpty { body["media"] = media.map { ["type": $0.type, "path": $0.path] } }
    if !history.isEmpty { body["history"] = history }
    req.httpBody = try JSONSerialization.data(withJSONObject: body)
    req.timeoutInterval = 120

    let (bytes, response) = try await URLSession.shared.bytes(for: req)
    let http = response as? HTTPURLResponse
    if http?.statusCode != 200 {
      var data = Data()
      for try await b in bytes { data.append(b) }
      let message = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["message"] as? String
      throw EmberError.server(message ?? "Torch isn't available right now. Try again in a minute.")
    }
    let left = (http?.value(forHTTPHeaderField: "X-Copilot-Remaining")).flatMap(Int.init)
    var data = Data(), last = Date.distantPast
    for try await b in bytes {
      data.append(b)
      // Redraw about 20 times a second, not per byte.
      if Date.now.timeIntervalSince(last) > 0.05 { last = .now; await onRaw(String(decoding: data, as: UTF8.self)) }
    }
    await onRaw(String(decoding: data, as: UTF8.self))
    return left
  }

  /// The member's own date, so work done tonight isn't dated tomorrow.
  static func localDay(_ d: Date = .now) -> String { let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"; return f.string(from: d) }

  /// Join a club Torch suggested: public clubs at once, the others as a request.
  static func joinClub(id: String, privacy: String, me: UUID) async throws {
    struct Member: Encodable { let communityId: String; let uid: UUID; let role: String }
    struct Request: Encodable { let communityId: String }
    if privacy == "public" { try await supabase.from("community_members").insert(Member(communityId: id, uid: me, role: "member")).execute() }
    else { try await supabase.from("community_requests").insert(Request(communityId: id)).execute() }
  }
}
