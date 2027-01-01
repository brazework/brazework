import SwiftUI

// Record: what you've done and who signed it. Your signed work is a brain you can ask, and it answers only
// from results people signed, lighting the ones it used. Then the results themselves, by year.
struct RecordView: View {
  @Environment(AppNav.self) private var nav
  var body: some View {
    switch nav.record {
    case .results: MeView()
    case .projects: BuildView()
    }
  }
}

struct RecordParts: View {
  @Environment(AppNav.self) private var nav
  var body: some View { @Bindable var nav = nav; PartPicker(parts: RecordPart.allCases, on: $nav.record) }
}

struct MeView: View {
  @Environment(Session.self) private var session
  @Environment(\.palette) private var p
  @State private var film = ScrollFilm()
  @State private var editing = false
  @State private var showSettings = false
  @State private var showProfile = false
  @State private var showSaved = false
  @State private var testReport: ReportTarget?
  @State private var record: [RecordItem]?
  @State private var brain = BrainChat()

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 0) {
          if let me = session.profile { top(me) }
          VStack(alignment: .leading, spacing: 18) {
            BrainAnswers(chat: brain, titles: titles)
            RecordList(items: record)
              .padding(18)
              .background(p.surface, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
              .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
          }
          .padding(.horizontal, 16).padding(.top, 18).padding(.bottom, 24)
        }
      }
      .scrollDismissesKeyboard(.interactively)
      .onScrollGeometryChange(for: CGFloat.self) { $0.contentOffset.y + $0.contentInsets.top } action: { _, y in film.y = y }
      .background(p.bg)
      .placeRoot()
      .navigationTitle("Record")
      .toolbarVisibility(.hidden, for: .navigationBar)
      .task { await loadRecord() }
      .refreshable { await loadRecord() }
      .sheet(isPresented: $editing) { if let me = session.profile { EditProfileView(profile: me) } }
      #if DEBUG
      .task {
        let env = ProcessInfo.processInfo.environment
        if env["FORGE_TEST_EDIT_PROFILE"] != nil { editing = true }
        if env["FORGE_TEST_SETTINGS"] != nil { showSettings = true }
        if env["FORGE_TEST_REPORT"] != nil { testReport = ReportTarget(kind: .post, id: "x", title: "Report post") }
      }
      .sheet(item: $testReport) { ReportSheet(kind: $0.kind, targetId: $0.id, title: $0.title) }
      #endif
      .navigationDestination(isPresented: $showSettings) { SettingsView() }
      .navigationDestination(isPresented: $showSaved) { SavedPostsView() }
      .navigationDestination(isPresented: $showProfile) { if let me = session.profile { ProfileView(id: me.id) } }
      .navigationDestination(for: PersonRoute.self) { ProfileView(id: $0.id) }
      .navigationDestination(for: Post.self) { PostLoader(id: $0.id) }
      .navigationDestination(for: InboxItem.self) { ThreadView(item: $0) }
    }
  }

  private var facts: [BrainFact] { Brain.facts(record ?? []) }
  private var titles: [String: BrainFact] { Dictionary(facts.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a }) }

  private func top(_ me: Profile) -> some View {
    let facts = facts
    return ForgeScene(film: film, height: 520) {
      ForgeBrain(lit: facts.count, using: Set(facts.indices.filter { brain.using.contains(facts[$0].id) }), film: film, thinking: brain.busy)
        .frame(height: 300).padding(.top, 56)
    } content: {
      VStack(alignment: .leading, spacing: 0) {
        HStack(spacing: 8) {
          RecordParts()
          ShareLink(item: Env.web("/u/\(me.id.uuidString.lowercased())")) {
            Icon("square.and.arrow.up").font(.system(size: 17)).foregroundStyle(ForgeTone.title).frame(width: 44, height: 44).background(.white.opacity(0.08), in: Circle())
          }
          .accessibilityLabel("Share my record")
          Menu {
            Button { showProfile = true } label: { Label("View your profile", icon: "person.crop.circle") }
            Button { editing = true } label: { Label("Edit profile", icon: "pencil") }
            Button { showSaved = true } label: { Label("Saved", icon: "bookmark") }
            Button { showSettings = true } label: { Label("Settings", icon: "gearshape") }
            Button("Sign out", role: .destructive) { Task { await session.signOut() } }
          } label: {
            Icon("ellipsis").font(.system(size: 17)).foregroundStyle(ForgeTone.title).frame(width: 44, height: 44).background(.white.opacity(0.08), in: Circle())
          }
          .accessibilityLabel("More")
        }
        Spacer(minLength: 268)
        Text("Ask your record").font(.system(size: 34, weight: .light)).tracking(-1.2).foregroundStyle(ForgeTone.title).accessibilityAddTraits(.isHeader)
        Text(facts.isEmpty ? "It answers from public results people signed. Yours will light up here." : "It answers only from the \(facts.count) public \(facts.count == 1 ? "result" : "results") people signed.")
          .font(.subheadline).foregroundStyle(ForgeTone.sub).fixedSize(horizontal: false, vertical: true).padding(.top, 4)
        BrainBox(chat: brain, member: me.id, first: me.firstName, own: true, facts: facts).padding(.top, 16)
      }
      .padding(.horizontal, 20)
    }
  }

  private func loadRecord() async {
    guard let me = session.userId else { return }
    let now = (try? await API.record(of: me)) ?? record ?? []
    withAnimation(.smooth) { record = now }
  }
}
