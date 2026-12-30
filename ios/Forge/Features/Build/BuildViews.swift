import SwiftUI

// Projects: what you're making (the web's Projects place). Each project (a Build here) is a card with where it stands on the
// way from built to signed and the one thing worth doing next (ForgeKit/Builds.swift, the same rule
// as the web). Under the forge band (BRA-87): what's signed across your projects with twelve weekly
// bars, and on each card the built-then-signed bar. Logging opens the composer; starting a project
// and asking someone to sign are native sheets.
struct BuildView: View {
  @Environment(Session.self) private var session
  @Environment(\.palette) private var p
  @Environment(\.openURL) private var openURL
  @State private var builds: [Build]?
  @State private var compose = false
  @State private var newProject = false
  @State private var asking: Build?
  @State private var balance: RecordBalance?
  @State private var path = NavigationPath()

  var body: some View {
    NavigationStack(path: $path) {
      ScrollView {
        LazyVStack(alignment: .leading, spacing: 14) {
          ProjectsHero(builds: builds ?? [], balance: balance, start: { newProject = true }, log: { compose = true })
            .environment(\.placeParts, .record)
          if let builds {
            if builds.isEmpty {
              EmptyBuilds { newProject = true }
            } else {
              ForEach(builds) { b in
                BuildCard(build: b, log: { compose = true }, open: { path.append(b) }, ask: { asking = b })
              }
              Button { newProject = true } label: {
                Label("Start a new project", icon: "plus")
                  .font(.subheadline.weight(.medium)).foregroundStyle(p.muted)
                  .frame(maxWidth: .infinity, minHeight: 48)
                  .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(p.border, style: StrokeStyle(lineWidth: 1, dash: [5, 4])))
              }
              .buttonStyle(.plain)
            }
          } else {
            ForEach(0..<2, id: \.self) { _ in RoundedRectangle(cornerRadius: 24, style: .continuous).fill(p.surface).frame(height: 190) }
          }
        }
        .padding(.horizontal, 16).padding(.bottom, 24)
      }
      .background(p.bg)
      .placeRoot()
      .navigationTitle("Projects")
      .toolbarVisibility(.hidden, for: .navigationBar)
      .refreshable { await load() }
      .task { await load() }
      .sheet(isPresented: $compose, onDismiss: { Task { await load() } }) { ComposerView(initialKind: "update") { } }
      .sheet(isPresented: $newProject, onDismiss: { Task { await load() } }) { NewProjectView { _ in } }
      .sheet(item: $asking, onDismiss: { Task { await load() } }) { b in AddMilestoneView(projects: builds ?? [b], start: b.id) }
      .navigationDestination(for: Build.self) { ProjectDetailView(build: $0) }
    }
  }

  private func load() async {
    guard let me = session.userId else { return }
    // The balance and its weeks read the same milestones as the cards: the ones on these projects.
    let bNow = try? await API.myBuilds(me: me)
    let rNow = try? await API.recordBalance(projects: (bNow ?? builds ?? []).map(\.id))
    withAnimation(.snappy) { builds = bNow ?? builds ?? []; balance = rNow ?? balance ?? .empty }
  }
}

// The top of Projects: the calm forge, and under the seam what's signed across your projects as the
// balance, with twelve weeks of signing as small bars beside it (the web's WeekBars).
private struct ProjectsHero: View {
  let builds: [Build]
  let balance: RecordBalance?
  var start: () -> Void
  var log: () -> Void
  @Environment(\.palette) private var p

  var body: some View {
    let signed = builds.reduce(0) { $0 + $1.counts.verified }, waiting = builds.reduce(0) { $0 + $1.counts.waiting }
    let updates = builds.reduce(0) { $0 + $1.counts.updates }
    ForgeHero(eyebrow: "What you're making", title: "Projects") { EmptyView() } content: {
      VStack(alignment: .leading, spacing: 0) {
        Text(builds.count > 1 ? "Signed across \(builds.count) projects" : builds.count == 1 ? "Signed on your project" : "Signed on your projects").font(.footnote).foregroundStyle(p.muted)
        HStack(alignment: .bottom) {
          BalanceNumber(value: balance?.total ?? signed)
          Spacer(minLength: 12)
          if let balance, !balance.weeks.isEmpty { WeekBars(weeks: balance.weeks.map(\.signed)) }
        }
        .padding(.top, 6)
        (Text("\(waiting)").fontWeight(.medium).foregroundStyle(waiting > 0 ? p.wait : p.text) + Text(" waiting · ") + Text("\(updates)").fontWeight(.medium).foregroundStyle(p.text) + Text(updates == 1 ? " update" : " updates"))
          .font(.footnote).foregroundStyle(p.muted).padding(.top, 10)
        HStack(spacing: 8) {
          Button("Start a project", action: start).buttonStyle(InkButtonStyle())
          if !builds.isEmpty { Button("Log an update", action: log).buttonStyle(PillButtonStyle()) }
        }
        .padding(.top, 14)
      }
      .padding(.horizontal, 20).padding(.vertical, 18)
      .accessibilityElement(children: .contain)
    }
  }
}

/// Twelve weeks as small bars (web/src/components/app/page-hero.tsx WeekBars): copper where something
/// was signed, taller and stronger the more was; a hairline stub where nothing was.
struct WeekBars: View {
  let weeks: [Int]
  @Environment(\.palette) private var p
  var body: some View {
    let peak = Double(max(1, weeks.max() ?? 1))
    HStack(alignment: .bottom, spacing: 3) {
      ForEach(Array(weeks.enumerated()), id: \.offset) { _, n in
        Capsule().fill(n > 0 ? p.brand : p.border)
          .frame(width: 5, height: 40 * (n > 0 ? 0.3 + Double(n) / peak * 0.7 : 0.18))
          .opacity(n > 0 ? 0.55 + Double(n) / peak * 0.45 : 1)
      }
    }
    .frame(height: 40, alignment: .bottom)
    .padding(.bottom, 4)
    .accessibilityElement()
    .accessibilityLabel("Signed each week, the last \(weeks.count) weeks: " + weeks.map(String.init).joined(separator: ", "))
  }
}

struct BuildCard: View {
  let build: Build
  var log: () -> Void
  var open: () -> Void
  var ask: () -> Void = {}
  @Environment(AppNav.self) private var nav
  @Environment(\.palette) private var p

  var body: some View {
    let step = BuildLogic.next(build.counts)
    Card {
      VStack(alignment: .leading, spacing: 12) {
        HStack(alignment: .top, spacing: 10) {
          VStack(alignment: .leading, spacing: 4) {
            Text(build.title).font(.headline).foregroundStyle(p.text).lineLimit(2)
            HStack(spacing: 6) {
              Circle().fill(build.completed ? p.ok : p.wait).frame(width: 6, height: 6)
              Text(build.completed ? "Completed" : "In progress")
              Text("· updated \(timeAgo(build.updatedAt))")
              if build.isPrivate { Label("Private", icon: "lock").labelStyle(.titleAndIcon) }
            }
            .font(.caption).foregroundStyle(p.muted)
          }
          Spacer(minLength: 0)
          Button(action: open) { Icon("arrow.up.right").font(.footnote.weight(.semibold)).foregroundStyle(p.muted).frame(width: 32, height: 32).background(p.surface2, in: Circle()) }
            .buttonStyle(.plain).accessibilityLabel("Open \(build.title)")
        }
        if !build.summary.isEmpty { Text(build.summary).font(.subheadline).foregroundStyle(p.text2).lineLimit(2) }

        // Built, then signed: one bar for how much of this project is signed, waiting and only logged.
        BuiltSignedBar(counts: build.counts)
        // The one next step, and why.
        VStack(alignment: .leading, spacing: 8) {
          (Text("Next: \(step.label). ").fontWeight(.semibold).foregroundStyle(p.text2) + Text(step.hint).foregroundStyle(p.muted)).font(.footnote)
          HStack(spacing: 8) {
            // The same buttons as the web's card: one primary, from the next step.
            if step.kind == .verify {
              Button("Get it signed", icon: "checkmark.shield", action: ask).buttonStyle(PrimaryButtonStyle())
              Button("Log update", icon: "plus", action: log).buttonStyle(QuietButtonStyle())
            } else {
              Button("Log update", icon: "plus", action: log).buttonStyle(PrimaryButtonStyle())
              Button(build.counts.verified > 0 ? "Milestones" : "Add a milestone", icon: "checkmark.shield", action: open).buttonStyle(QuietButtonStyle())
            }
          }
          if build.counts.verified > 0 {
            Button { nav.show(.me) } label: { Label("On your record", icon: "checkmark.seal").font(.footnote.weight(.medium)).foregroundStyle(p.text2) }
              .buttonStyle(.plain)
          }
        }
      }
    }
  }
}

struct QuietButtonStyle: ButtonStyle {
  @Environment(\.palette) private var p
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.subheadline.weight(.medium)).foregroundStyle(p.text)
      .padding(.horizontal, 14).frame(minHeight: 40)
      .overlay(Capsule().strokeBorder(p.border, lineWidth: 1))
      .opacity(configuration.isPressed ? 0.6 : 1)
  }
}

private struct EmptyBuilds: View {
  var start: () -> Void
  @Environment(\.palette) private var p
  var body: some View {
    Card {
      VStack(alignment: .leading, spacing: 10) {
        Icon("hammer").font(.title2).foregroundStyle(p.text)
        Text("Start your first project").font(.title3.weight(.bold)).foregroundStyle(p.text)
        Text("A project is anything you're building: a robot, a rocket, a model, an experiment, an app. Post updates as you go, and your club verifies the milestones.").font(.subheadline).foregroundStyle(p.muted)
        Button("Start a project", icon: "plus", action: start).buttonStyle(PrimaryButtonStyle()).padding(.top, 4)
      }
    }
  }
}

/// A project's work as one bar: green signed, amber waiting, grey logged (updates not yet asked about).
struct BuiltSignedBar: View {
  let counts: BuildCounts
  @Environment(\.palette) private var p
  @Environment(\.accessibilityReduceMotion) private var still
  @State private var shown = false

  var body: some View {
    let parts: [(Int, Color, String)] = [(counts.verified, p.ok, "signed"), (counts.waiting, p.wait.opacity(0.75), "waiting"), (counts.updates, p.border, "logged")]
    let total = max(1, parts.reduce(0) { $0 + $1.0 })
    VStack(alignment: .leading, spacing: 6) {
      GeometryReader { g in
        HStack(spacing: 3) {
          ForEach(Array(parts.enumerated()), id: \.offset) { _, part in
            if part.0 > 0 {
              Capsule().fill(part.1).frame(width: max(6, (g.size.width - 6) * CGFloat(part.0) / CGFloat(total) * (shown ? 1 : 0.02)))
            }
          }
          if parts.allSatisfy({ $0.0 == 0 }) { Capsule().fill(p.surface2) }
        }
      }
      .frame(height: 8)
      HStack(spacing: 14) {
        ForEach(Array(parts.enumerated()), id: \.offset) { _, part in
          (Text("\(part.0)").fontWeight(.semibold).foregroundStyle(part.2 == "signed" ? p.ok : part.2 == "waiting" ? p.wait : p.text) + Text(" \(part.2)"))
            .font(.caption).foregroundStyle(p.muted)
        }
      }
    }
    .onAppear { if still { shown = true } else { withAnimation(.smooth(duration: 0.7).delay(0.1)) { shown = true } } }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("\(counts.verified) signed, \(counts.waiting) waiting, \(counts.updates) logged")
  }
}
