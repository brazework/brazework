import SwiftUI

struct MeView: View {
  @Environment(Session.self) private var session
  @Environment(\.palette) private var p
  @Environment(\.openURL) private var openURL
  @AppStorage("forge-skin") private var skin = Skin.forge.rawValue
  @AppStorage("forge-appearance") private var appearance = "system"
  @State private var editing = false
  @State private var showSettings = false
  @State private var testReport: ReportTarget?
  @State private var record: [RecordItem]?

  var body: some View {
    NavigationStack {
      List {
        // The record leads, under the forge (BRA-87): your signed results as the balance, a ring of who
        // signed them, then the work itself by year.
        if let me = session.profile {
          RecordHero(profile: me, items: record, edit: { editing = true })
            .listRowInsets(EdgeInsets()).listRowBackground(Color.clear).listRowSeparator(.hidden)
          Section {
            NavigationLink("View your profile", value: PersonRoute(id: me.id)).font(.subheadline.weight(.medium))
          }
          .listRowBackground(p.surface)
        }
        // The record leads: the work someone signed comes before everything else here.
        Section { RecordList(items: record).listRowBackground(p.surface) }
        Section("Look") {
          Picker("Appearance", selection: $appearance) {
            Text("System").tag("system"); Text("Light").tag("light"); Text("Dark").tag("dark")
          }
          .pickerStyle(.segmented)
          .listRowBackground(p.surface)
          ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 14) {
              ForEach(Skin.allCases) { s in
                let sp = Palette.of(s, dark: false)
                Button { withAnimation(.snappy) { skin = s.rawValue } } label: {
                  VStack(spacing: 6) {
                    Circle().fill(sp.gradient).frame(width: 40, height: 40)
                      .overlay(Circle().strokeBorder(skin == s.rawValue ? p.accent : .clear, lineWidth: 2.5).padding(-4))
                    Text(s.label).font(.caption).foregroundStyle(skin == s.rawValue ? p.text : p.muted)
                  }
                }
                .buttonStyle(.plain)
                .accessibilityLabel("\(s.label) theme")
                .accessibilityAddTraits(skin == s.rawValue ? .isSelected : [])
              }
            }
            .padding(.vertical, 8).padding(.horizontal, 4)
          }
          .listRowBackground(p.surface)
        }
        Section {
          Button { editing = true } label: { Label("Edit profile", icon: "person.crop.circle").foregroundStyle(p.text) }
          NavigationLink { SavedPostsView() } label: { Label("Saved", icon: "bookmark").foregroundStyle(p.text) }
          NavigationLink { SettingsView() } label: { Label("Settings", icon: "gearshape").foregroundStyle(p.text) }
          link("Ask Ember", "sparkles", "copilot")
        }
        .listRowBackground(p.surface)
        Section {
          Button("Sign out", role: .destructive) { Task { await session.signOut() } }
        }
        .listRowBackground(p.surface)
      }
      .scrollContentBackground(.hidden)
      .background(p.bg)
      .navigationTitle("Record")
      .toolbarVisibility(.hidden, for: .navigationBar)
      .contentMargins(.top, 8, for: .scrollContent)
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
      .navigationDestination(isPresented: $showSettings) { SettingsView() }
      .sheet(item: $testReport) { ReportSheet(kind: $0.kind, targetId: $0.id, title: $0.title) }
      #endif
      .navigationDestination(for: PersonRoute.self) { ProfileView(id: $0.id) }
      .navigationDestination(for: Post.self) { PostLoader(id: $0.id) }
      .navigationDestination(for: InboxItem.self) { ThreadView(item: $0) }
    }
  }

  private func loadRecord() async {
    guard let me = session.userId else { return }
    record = (try? await API.record(of: me)) ?? record ?? []
  }

  private func link(_ title: String, _ icon: String, _ path: String) -> some View {
    Button { openURL(Env.web(path)) } label: {
      HStack { Label(title, icon: icon).foregroundStyle(p.text); Spacer(); Icon("arrow.up.right").font(.caption).foregroundStyle(p.faint) }
    }
  }
}

/// The top of Record: the calm forge with your name and field, and under the seam your signed results
/// with a ring of who stood behind them: club officers, people who signed it themselves, GitHub.
struct RecordHero: View {
  let profile: Profile
  let items: [RecordItem]?
  var edit: () -> Void
  @Environment(\.palette) private var p
  @Environment(\.accessibilityReduceMotion) private var still
  @State private var drawn: CGFloat = 0

  var body: some View {
    let signers = RecordLogic.signers(items ?? []), counts = RecordLogic.counts(items ?? [])
    let total = counts.signed + counts.backed
    let parts: [(n: Int, color: Color, label: String)] = [(signers.clubs, p.brand, "signed by a club"), (signers.people, p.ok, "signed by people"), (signers.github, p.info, "backed on GitHub")]
    ForgeHero(eyebrow: profile.field.isEmpty ? nil : profile.field, title: profile.name, sub: profile.headline.isEmpty ? nil : profile.headline) {
      Avatar(first: profile.firstName, last: profile.lastName, path: profile.avatarPath, size: 52)
        .overlay(Circle().strokeBorder(Color(hex: 0xFFBE8C).opacity(0.5), lineWidth: 2))
    } content: {
      VStack(alignment: .leading, spacing: 0) {
        HStack(alignment: .bottom) {
          VStack(alignment: .leading, spacing: 6) {
            Text("Signed results").font(.footnote).foregroundStyle(p.muted)
            BalanceNumber(value: total)
            Text(counts.waiting > 0 ? "\(counts.waiting) waiting to be signed" : "Nothing waiting to be signed").font(.footnote).foregroundStyle(p.faint)
          }
          Spacer(minLength: 12)
          ring(parts, total: total).frame(width: 92, height: 92)
        }
        if total > 0 {
          HStack(spacing: 14) {
            ForEach(Array(parts.enumerated()), id: \.offset) { _, part in
              if part.n > 0 {
                HStack(spacing: 5) { Circle().fill(part.color).frame(width: 7, height: 7); Text("\(part.n) \(part.label)") }
              }
            }
          }
          .font(.caption).foregroundStyle(p.muted).padding(.top, 12)
        }
        HStack(spacing: 8) {
          ShareLink(item: Env.web("/u/\(profile.id.uuidString.lowercased())")) { Text("Share my record") }.buttonStyle(InkButtonStyle())
          Button("Edit profile", action: edit).buttonStyle(PillButtonStyle())
        }
        .padding(.top, 14)
      }
      .padding(.horizontal, 20).padding(.vertical, 18)
    }
    .onAppear { if still { drawn = 1 } else if drawn == 0 { withAnimation(.smooth(duration: 0.9).delay(0.15)) { drawn = 1 } } }
  }

  /// Who signed, as a ring: each kind its share of the circle, drawn in once.
  private func ring(_ parts: [(n: Int, color: Color, label: String)], total: Int) -> some View {
    ZStack {
      Circle().stroke(p.surface2, lineWidth: 10)
      if total > 0 {
        let ends = parts.reduce(into: [CGFloat]()) { acc, part in acc.append((acc.last ?? 0) + CGFloat(part.n) / CGFloat(total)) }
        ForEach(Array(parts.enumerated()), id: \.offset) { i, part in
          let start = i == 0 ? 0 : ends[i - 1]
          if part.n > 0 {
            Circle().trim(from: start * drawn, to: max(start, ends[i] - 0.012) * drawn)
              .stroke(part.color, style: StrokeStyle(lineWidth: 10, lineCap: .butt))
              .rotationEffect(.degrees(-90))
          }
        }
      }
    }
    .accessibilityElement()
    .accessibilityLabel(total == 0 ? "Nothing signed yet" : "Who signed: " + parts.filter { $0.n > 0 }.map { "\($0.n) \($0.label)" }.joined(separator: ", "))
  }
}
