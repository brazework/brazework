import SwiftUI

// Ember on iPhone: the web's /copilot as one chat, with the web's orb (Design/EmberOrb.swift). Say what you did or what you need; Ember looks
// it up on Brazework and prepares each step as a card you approve (ForgeKit/Ember.swift talks to the
// same route the web does). Cards the iPhone can do itself (post, join, follow, RSVP, message) run
// here; the rest open the page on the web that finishes them.
struct EmberView: View {
  var initial = ""
  var initialDraft = ""
  @Environment(Session.self) private var session
  @Environment(AppNav.self) private var nav
  @Environment(\.palette) private var p
  @Environment(\.dismiss) private var dismiss
  @Environment(\.openURL) private var openURL
  @State private var turns: [TorchTurn] = []
  @State private var input = ""
  @State private var busy = false
  @State private var job: Task<Void, Never>?
  @State private var left: Int?
  @State private var done: [String: String] = [:]
  @State private var working: String?
  @State private var proposal: EmberCard?
  @State private var proposalProjects: [Build] = []
  @FocusState private var focused: Bool

  var body: some View {
    NavigationStack {
      ScrollViewReader { proxy in
        ScrollView {
          VStack(alignment: .leading, spacing: 18) {
            if turns.isEmpty { hero } else { ForEach(turns) { turn in row(turn) } }
            Color.clear.frame(height: 1).id("end")
          }
          .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 16)
        }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: turns) { withAnimation(.snappy) { proxy.scrollTo("end", anchor: .bottom) } }
      }
      .background(p.bg)
      .safeAreaInset(edge: .bottom) { composer }
      .navigationTitle("Torch").navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .topBarLeading) { Button("Close", icon: "xmark") { dismiss() } }
        if !turns.isEmpty {
          ToolbarItem(placement: .topBarTrailing) {
            Button("New chat", icon: "square.and.pencil") { withAnimation(.snappy) { turns = []; done = [:] } }.disabled(busy)
          }
        }
      }
    }
    .sheet(item: $proposal) { card in
      if card.kind == "project" {
        NewProjectView(draft: card.projectDraft) { _ in done[card.id] = "Project saved" }
      } else {
        AddMilestoneView(projects: proposalProjects, start: card["project_id"], draft: card.milestoneDraft) { result in
          done[card.id] = result
        }
      }
    }
    .task {
      if !initial.isEmpty, turns.isEmpty {
        input = initial
        await send()
      } else if input.isEmpty {
        input = initialDraft
      }
    }
  }

  // MARK: Empty chat: who Ember is and what it does in one tap.

  private var hero: some View {
    VStack(alignment: .leading, spacing: 0) {
      ForgeScene(film: ScrollFilm(), height: 300) { EmptyView() } content: {
        VStack(spacing: 22) {
          EmberOrb(size: 132, mood: busy ? .thinking : .idle).padding(.top, 34)
          Text(EmberLogic.greeting(session.profile?.firstName ?? "")).font(.system(size: 32, weight: .light)).tracking(-1.1).foregroundStyle(ForgeTone.title).multilineTextAlignment(.center).accessibilityAddTraits(.isHeader)
        }
        .frame(maxWidth: .infinity)
      }
      .padding(.horizontal, -16)
      VStack(alignment: .leading, spacing: 0) {
        ForEach(Array(EmberLogic.starts(opening: nil).enumerated()), id: \.element.id) { i, a in
          if i > 0 { Divider().overlay(p.border) }
          Button { tap(a) } label: {
            VStack(alignment: .leading, spacing: 2) {
              Text(a.label).font(.system(size: 18, weight: .regular)).tracking(-0.2).foregroundStyle(p.text)
              if let f = a.finish { Text(f).font(.footnote).foregroundStyle(p.muted) }
            }
            .frame(maxWidth: .infinity, minHeight: 58, alignment: .leading).contentShape(.rect)
          }
          .buttonStyle(.plain).accessibilityIdentifier("torch-start-\(a.id)")
        }
      }
      .padding(.top, 26)
    }
  }

  /// Torch's bold and links, shown as such.
  private static func styled(_ raw: String) -> AttributedString {
    let t = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    return (try? AttributedString(markdown: t, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))) ?? AttributedString(t)
  }

  private func tap(_ a: EmberAction) {
    input = a.text
    if a.finish == nil { run() } else { focused = true }
  }

  // MARK: The chat

  @ViewBuilder private func row(_ turn: TorchTurn) -> some View {
    if turn.user {
      HStack {
        Spacer(minLength: 48)
        Text(turn.raw).font(.body).foregroundStyle(p.text)
          .padding(.horizontal, 14).padding(.vertical, 10)
          .background(p.surface2, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
      }
    } else {
      let r = turn.parsed
      HStack(alignment: .top, spacing: 10) {
        EmberMark(size: 28, thinking: busy && turn.id == turns.last?.id && r.text.isEmpty)
        VStack(alignment: .leading, spacing: 10) {
          if !r.tools.isEmpty {
            VStack(alignment: .leading, spacing: 4) {
              ForEach(Array(r.tools.enumerated()), id: \.offset) { i, tool in
                let current = busy && turn.id == turns.last?.id && i == r.tools.count - 1 && r.text.isEmpty
                Label(EmberLogic.doing(tool) + (current ? "…" : ""), icon: current ? "magnifyingglass" : "checkmark")
                  .font(.caption).foregroundStyle(p.faint)
              }
            }
          }
          if !r.text.isEmpty {
            Text(Self.styled(r.text)).font(.body).foregroundStyle(turn.failed ? p.danger : p.text)
              .textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
          } else if busy && turn.id == turns.last?.id && r.tools.isEmpty {
            Text("Thinking…").font(.subheadline).foregroundStyle(p.faint)
          }
          ForEach(r.cards) { card in cardView(card) }
          if turn.id == turns.last?.id, !busy { offers(r, turn) }
        }
        Spacer(minLength: 0)
      }
    }
  }

  /// What you can tap next: Torch's own choices or follow-ups, and copy or try again.
  @ViewBuilder private func offers(_ r: EmberLogic.Parsed, _ turn: TorchTurn) -> some View {
    let taps = r.choice.isEmpty ? r.next : r.choice
    if !taps.isEmpty {
      FlowLayout(spacing: 8) {
        ForEach(taps, id: \.self) { t in
          Button(t) { input = t; run() }
            .font(.subheadline).foregroundStyle(p.text).multilineTextAlignment(.leading).padding(.horizontal, 14).padding(.vertical, 9)
            .background(p.surface, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(p.border, lineWidth: 0.5)).buttonStyle(PressStyle())
        }
      }
    }
    HStack(spacing: 4) {
      if turn.failed || turn.stopped {
        Button("Try again") { if let q = turns.last(where: \.user)?.raw { turns.removeLast(2); input = q; run() } }.font(.footnote.weight(.medium)).foregroundStyle(p.text).frame(minHeight: 44)
      } else if !r.text.isEmpty {
        Button { UIPasteboard.general.string = r.text } label: { Icon("doc.on.doc").font(.footnote).foregroundStyle(p.faint).frame(width: 44, height: 44, alignment: .leading).contentShape(.rect) }
          .buttonStyle(.plain).accessibilityLabel("Copy answer")
      }
    }
  }

  /// Sends what's in the box, and keeps hold of it so Stop can end it.
  private func run() { job = Task { await send() } }
  private func stop() { job?.cancel() }

  private func cardView(_ card: EmberCard) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(card.title).font(.subheadline.weight(.semibold)).foregroundStyle(p.text)
      if !card.detail.isEmpty {
        Text(card.detail).font(.subheadline).foregroundStyle(p.text2).fixedSize(horizontal: false, vertical: true).lineLimit(8)
      }
      if let state = done[card.id] {
        Label(state, icon: state == "Not now" ? "xmark" : "checkmark.circle.fill")
          .font(.footnote.weight(.semibold)).foregroundStyle(state == "Not now" ? p.faint : p.ok)
        if state != "Not now", card.kind == "signature" || card.kind == "milestone" {
          Button("View Record") { nav.show(.me); dismiss() }
            .buttonStyle(QuietButtonStyle())
        }
      } else {
        HStack(spacing: 8) {
          Button { Task { await confirm(card) } } label: {
            HStack(spacing: 6) {
              if working == card.id { ProgressView().controlSize(.small).tint(p.onAccent) }
              Text(card.confirmLabel)
              if !card.native { Icon("arrow.up.right") }
            }
          }
          .buttonStyle(PrimaryButtonStyle()).fixedSize().disabled(working != nil)
          Button("Not now") { done[card.id] = "Not now" }.font(.subheadline).foregroundStyle(p.muted).padding(.horizontal, 8)
        }
        if !card.native {
          Text("This one finishes on the web for now.").font(.caption).foregroundStyle(p.faint)
        }
      }
    }
    .padding(14)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(p.surface, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
  }

  private func confirm(_ card: EmberCard) async {
    guard card.native, let me = session.userId else {
      if let url = URL(string: card.webPath, relativeTo: Env.webURL)?.absoluteURL { openURL(url) }
      return
    }
    working = card.id
    defer { working = nil }
    do {
      switch card.kind {
      case "project":
        proposal = card
      case "milestone", "signature":
        proposalProjects = card["milestone_id"].isEmpty ? try await API.myBuilds(me: me) : []
        proposal = card
      case "post":
        try await API.createPost(body: card["body"], kind: card["postKind"].isEmpty ? "update" : card["postKind"])
        done[card.id] = "Posted"
      case "join":
        try await API.joinClub(id: card["club_id"], privacy: card["privacy"], me: me)
        done[card.id] = card["privacy"] == "public" ? "You're in" : "Asked to join"
      case "follow":
        guard let id = UUID(uuidString: card["person_id"]) else { return }
        try await API.setFollow(id, true, me: me)
        done[card.id] = "Following"
      case "rsvp":
        let going = card["cancel"] != "true"
        try await API.setGoing(card["event_id"], going, me: me)
        done[card.id] = going ? "You're going" : "RSVP cancelled"
      case "message":
        guard let id = UUID(uuidString: card["person_id"]) else { return }
        let convo = try await API.startConversation(with: id)
        try await API.send(convo, body: card["body"])
        done[card.id] = "Sent"
      case "apply":
        try await API.sendProof(role: card["role_id"], note: card["note"], results: card.results)
        done[card.id] = "Sent to \(card["company"])"
      default: break
      }
      UIImpactFeedbackGenerator(style: .light).impactOccurred()
    } catch {
      done[card.id] = nil
      turns.append(TorchTurn(user: false, raw: friendly(error), failed: true))
    }
  }

  // MARK: Composer

  private var composer: some View {
    VStack(spacing: 6) {
      HStack(alignment: .bottom, spacing: 10) {
        TextField("Ask Torch, or tell it what you did…", text: $input, axis: .vertical)
          .accessibilityIdentifier("torch-composer")
          .lineLimit(1...6).focused($focused)
          .padding(.horizontal, 16).padding(.vertical, 12)
          .background(p.surface, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
          .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
          .submitLabel(.send).onSubmit(run)
        Button { busy ? stop() : run() } label: {
          Group { if busy { RoundedRectangle(cornerRadius: 3).frame(width: 14, height: 14) } else { Icon("arrow.up") } }.font(.body.weight(.semibold)).foregroundStyle(p.onAccent)
            .frame(width: 44, height: 44).background(p.accent, in: Circle())
        }
        .disabled(!busy && input.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        .accessibilityLabel(busy ? "Stop" : "Send")
      }
      Text(left.map { "1 credit per message · \($0) credits left today." } ?? "1 credit per message. Torch prepares, you approve.")
        .font(.caption2).foregroundStyle(p.faint)
    }
    .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 8)
    .background(p.bg.opacity(0.96))
  }

  private func send() async {
    let q = input.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !q.isEmpty, !busy else { return }
    let history = TorchThread.history(turns, done.reduce(into: [:]) { out, d in
      if let card = turns.lazy.flatMap({ $0.parsed.cards }).first(where: { $0.id == d.key }) { out[d.key] = card.outcome(d.value == "Not now" ? "dismissed" : "confirmed", note: d.value) }
    })
    input = ""
    busy = true
    turns.append(TorchTurn(user: true, raw: q))
    turns.append(TorchTurn(user: false, raw: ""))
    let i = turns.count - 1
    do {
      left = try await API.askEmber(q, history: history) { raw in
        await MainActor.run { if turns.indices.contains(i) { turns[i].raw = raw } }
      } ?? left
    } catch {
      if Task.isCancelled {
        turns[i].stopped = true
        if turns[i].parsed.text.isEmpty { turns[i].raw = "Stopped." }
      } else {
        turns[i].raw = (error as? EmberError)?.errorDescription ?? friendly(error)
        turns[i].failed = true
      }
    }
    busy = false
  }
}

/// Ember's mark: the web's orb, swirling faster while it thinks.
struct EmberMark: View {
  var size: CGFloat = 28
  var thinking = false
  var body: some View { EmberOrb(size: size, mood: thinking ? .thinking : .idle) }
}
