import SwiftUI

@main
struct ForgeApp: App {
  @State private var session = Session()

  var body: some Scene {
    WindowGroup {
      RootView()
        .environment(session)
        .modifier(Themed())
        .task { await session.start() }
    }
  }
}

struct RootView: View {
  @Environment(Session.self) private var session
  @Environment(\.palette) private var p

  var body: some View {
    Group {
      switch session.state {
      case .loading: ZStack { p.bg.ignoresSafeArea(); ProgressView() }
      case .signedOut: SignInView()
      case .signedIn:
        if session.profile?.onboarded == false { OnboardingView() } else { MainTabs() }
      }
    }
    .animation(.smooth, value: session.state)
  }
}

struct MainTabs: View {
  @Environment(Session.self) private var session
  @Environment(\.scenePhase) private var phase
  @State private var nav = AppNav()

  var body: some View {
    // The system keeps each place's screen and scroll as you move between them; the bar is ours (PlaceBar.swift).
    TabView(selection: $nav.place) {
      Tab(value: Place.home) { FeedView().toolbarVisibility(.hidden, for: .tabBar) }
      Tab(value: Place.record) { RecordView().toolbarVisibility(.hidden, for: .tabBar) }
      Tab(value: Place.opportunities) { OpportunitiesView().toolbarVisibility(.hidden, for: .tabBar) }
    }
    .fullScreenCover(item: $nav.torch) { start in EmberView(initial: start.question, initialDraft: start.draft) }
    .environment(nav)
    .onChange(of: phase) { if phase == .active { Task { await session.refreshBadges() } } }
    .task { while !Task.isCancelled { try? await Task.sleep(for: .seconds(30)); await session.refreshBadges() } }
  }
}
