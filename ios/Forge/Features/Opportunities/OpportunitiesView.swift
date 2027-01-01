import SwiftUI

// Opportunities: where your record takes you. For you holds the openings companies posted, each with what it
// needs and which of your signed results already shows it (web/src/app/(app)/opportunities). Groups and Chats
// are the people behind it, in the same place.
struct OpportunitiesView: View {
  @Environment(AppNav.self) private var nav
  var body: some View {
    switch nav.opportunities {
    case .you: OpeningsView()
    case .groups: ClubsView()
    case .chats: MessagesView()
    }
  }
}

/// The parts of Opportunities, for the top of each.
struct OpportunityParts: View {
  @Environment(AppNav.self) private var nav
  var body: some View { @Bindable var nav = nav; PartPicker(parts: OpportunityPart.allCases, on: $nav.opportunities) }
}

struct OpeningsView: View {
  @Environment(Session.self) private var session
  @Environment(AppNav.self) private var nav
  @Environment(\.palette) private var p
  @State private var film = ScrollFilm()
  @State private var openings: [Opening]?
  @State private var titles: [String: String] = [:]
  @State private var sending: Opening?
  @State private var error: String?
  @State private var reading = false

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          top
          if let error { Text(error).font(.footnote).foregroundStyle(p.danger).padding(.horizontal, 20) }
          if let openings {
            if openings.isEmpty {
              EmptyState(icon: "safari", title: "No openings right now", message: "When a company posts one, you'll see here which of your signed results answer it.").padding(.top, 20)
            }
            ForEach(openings) { o in OpeningCard(opening: o, titles: titles, send: { sending = o }, takeBack: { takeBack(o) }).padding(.horizontal, 16) }
          } else {
            ForEach(0..<2, id: \.self) { _ in RoundedRectangle(cornerRadius: 24, style: .continuous).fill(p.surface).frame(height: 250).padding(.horizontal, 16) }
          }
        }
        .padding(.bottom, 24)
      }
      .onScrollGeometryChange(for: CGFloat.self) { $0.contentOffset.y + $0.contentInsets.top } action: { _, y in film.y = y }
      .background(p.bg)
      .navigationTitle("Opportunities")
      .toolbarVisibility(.hidden, for: .navigationBar)
      .placeRoot()
      .refreshable { await load() }
      .task {
        await load()
        // Torch reads the openings again only when they or your record changed.
        reading = true
        if await API.matchOpenings() { await load() }
        reading = false
      }
      .sheet(item: $sending, onDismiss: { Task { await load() } }) { o in SendProofView(opening: o, titles: titles) }
    }
  }

  private var top: some View {
    let ready = (openings ?? []).filter { $0.shown > 0 && $0.role.myState == nil }.count
    return ForgeScene(film: film, height: 176, embers: 0) { EmptyView() } content: {
      VStack(alignment: .leading, spacing: 0) {
        OpportunityParts()
        Spacer(minLength: 24)
        Text(openings == nil ? "Reading what's open" : ready > 0 ? "Your work answers\n\(ready == 1 ? "one opening" : "\(ready) openings")." : "Openings, and what\nthey ask for.")
          .font(.system(size: 34, weight: .light)).tracking(-1.2).foregroundStyle(ForgeTone.title).accessibilityAddTraits(.isHeader)
        Text(reading ? "Torch is checking them against your record…" : "Nothing goes to a company until you send it.").font(.footnote).foregroundStyle(ForgeTone.sub).padding(.top, 8)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(.horizontal, 20).padding(.bottom, 18)
    }
  }

  private func load() async {
    guard let me = session.userId else { return }
    do {
      let facts = Brain.facts((try? await API.record(of: me)) ?? [])
      let now = try await API.openings(me: me, have: Set(facts.map(\.id)))
      withAnimation(.snappy) { titles = Dictionary(facts.map { ($0.id, $0.title) }, uniquingKeysWith: { a, _ in a }); openings = now; error = nil }
    } catch { self.error = friendly(error); openings = openings ?? [] }
  }

  private func takeBack(_ o: Opening) {
    Task { do { try await API.takeBackProof(role: o.id); await load() } catch { self.error = friendly(error) } }
  }
}

/// One opening: each thing it needs, joined to the signed result that shows it, or a dashed gap and how to close it.
struct OpeningCard: View {
  let opening: Opening
  let titles: [String: String]
  var send: () -> Void
  var takeBack: () -> Void
  @Environment(AppNav.self) private var nav
  @Environment(\.palette) private var p

  var body: some View {
    let o = opening
    VStack(alignment: .leading, spacing: 0) {
      Text(o.role.title).font(.system(size: 22, weight: .regular)).tracking(-0.5).foregroundStyle(p.text)
      Text(o.role.line).font(.subheadline).foregroundStyle(p.muted).padding(.top, 2)
      VStack(alignment: .leading, spacing: 0) {
        ForEach(Array(o.needs.enumerated()), id: \.offset) { i, n in
          if i > 0 { Divider().overlay(p.border) }
          need(n)
        }
      }
      .padding(.top, 12)
      if let s = o.role.myState {
        HStack {
          Label(Opportunities.state(s), icon: "checkmark.circle.fill").font(.subheadline.weight(.medium)).foregroundStyle(p.ok)
          Spacer()
          if s != "talking" && s != "closed" { Button("Take it back", action: takeBack).font(.footnote).foregroundStyle(p.muted).frame(minHeight: 44) }
        }
        .padding(.top, 10)
      } else if o.shown > 0 {
        Button(action: send) { Text("Send my proof").frame(maxWidth: .infinity) }.buttonStyle(InkButtonStyle()).padding(.top, 14)
      }
    }
    .padding(18)
    .background(p.surface, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
  }

  @ViewBuilder private func need(_ n: RoleMatch.Need) -> some View {
    let shown = n.results.first.flatMap { titles[$0] }
    VStack(alignment: .leading, spacing: 5) {
      Text(n.need).font(.subheadline).foregroundStyle(p.text)
      if let shown {
        HStack(alignment: .top, spacing: 8) {
          Icon("checkmark.seal.fill").font(.footnote).foregroundStyle(p.ok).padding(.top, 1)
          Text(shown).font(.footnote).foregroundStyle(p.muted).fixedSize(horizontal: false, vertical: true)
        }
      } else {
        Button { nav.torch = TorchStart(question: Opportunities.getSigned(n.need, opening)) } label: {
          HStack(spacing: 8) {
            Circle().strokeBorder(p.wait, style: StrokeStyle(lineWidth: 1.4, dash: [3, 2.5])).frame(width: 14, height: 14)
            Text("Nothing signed yet. Get this signed").font(.footnote).foregroundStyle(p.wait)
          }
          .frame(minHeight: 32).contentShape(.rect)
        }
        .buttonStyle(.plain)
      }
    }
    .padding(.vertical, 10)
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

/// What the company will see, before you send it.
struct SendProofView: View {
  let opening: Opening
  let titles: [String: String]
  @Environment(\.palette) private var p
  @Environment(\.dismiss) private var dismiss
  @State private var note = ""
  @State private var busy = false
  @State private var error: String?

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 16) {
          Text("\(opening.role.orgName) will see these results and who signed them.").font(.title3.weight(.light)).foregroundStyle(p.text)
          VStack(alignment: .leading, spacing: 12) {
            ForEach(opening.proof, id: \.self) { id in Label(titles[id] ?? "A signed result", icon: "checkmark.seal.fill").font(.subheadline).foregroundStyle(p.text) }
          }
          Text("A note from you").font(.footnote).foregroundStyle(p.muted)
          TextField("Why this one?", text: $note, axis: .vertical).lineLimit(3...8).padding(14)
            .background(p.surface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
          if let error { Text(error).font(.footnote).foregroundStyle(p.danger) }
          Button { Task { await send() } } label: { Text(busy ? "Sending…" : "Send to \(opening.role.orgName)").frame(maxWidth: .infinity) }.buttonStyle(InkButtonStyle()).disabled(busy)
        }
        .padding(20)
      }
      .background(p.bg)
      .navigationTitle(opening.role.title).navigationBarTitleDisplayMode(.inline)
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
      .onAppear { if note.isEmpty { note = opening.match?.note ?? "" } }
    }
  }

  private func send() async {
    busy = true; defer { busy = false }
    do { try await API.sendProof(role: opening.id, note: note, results: opening.proof); dismiss() } catch { self.error = friendly(error) }
  }
}
