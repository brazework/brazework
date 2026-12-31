import SwiftUI

// Clubs and events: where members meet (BRA-91). The calm forge with your clubs as the balance and
// their marks beside it, Clubs and Events as ink and pill, then your clubs and the ones to find as cards.
struct ClubsView: View {
  enum Section: String, CaseIterable { case clubs = "Clubs", events = "Events" }
  @Environment(Session.self) private var session
  @Environment(\.palette) private var p
  @State private var section: Section = {
    #if DEBUG
    if ProcessInfo.processInfo.environment["FORGE_TEST_SECTION"] == "events" { return .events }
    #endif
    return .clubs
  }()
  @State private var mine: [Club]?
  @State private var discover: [Club] = []
  @State private var events: [ForgeEvent]?
  @State private var going: Set<String> = []
  @State private var query = ""
  @State private var path = NavigationPath()

  var body: some View {
    NavigationStack(path: $path) {
      ScrollView {
        VStack(spacing: 14) {
          ClubsHero(mine: mine, eventsThisWeek: WeekEvents.thisWeek(events ?? []).count, section: $section)
            .environment(\.placeParts, .opportunities)
          if section == .events { EventsList(events: events, going: going) } else { clubCards }
        }
        .padding(.horizontal, 16).padding(.bottom, 24)
        .animation(.snappy, value: section)
      }
      .background(p.bg)
      .placeRoot()
      .toolbarVisibility(.hidden, for: .navigationBar)
      .refreshable { await load() }
      .task {
        await load()
        #if DEBUG
        // For screenshots: FORGE_TEST_CLUB=<club id> opens that club.
        if let id = ProcessInfo.processInfo.environment["FORGE_TEST_CLUB"], path.isEmpty, let c = (mine ?? []).first(where: { $0.id == id }) ?? discover.first(where: { $0.id == id }) { path.append(c) }
        if section == .events, ProcessInfo.processInfo.environment["FORGE_TEST_EVENT"] == "first", path.isEmpty, let event = events?.first {
          path.append(event)
        }
        #endif
      }
      .navigationTitle(section.rawValue)
      .navigationDestination(for: Club.self) { ClubView(club: $0) }
      .navigationDestination(for: ForgeEvent.self) { EventDetailView(event: $0) }
      .navigationDestination(for: Post.self) { PostLoader(id: $0.id) }
      .navigationDestination(for: PersonRoute.self) { ProfileView(id: $0.id) }
      .navigationDestination(for: InboxItem.self) { ThreadView(item: $0) }
    }
  }

  @ViewBuilder private var clubCards: some View {
    HStack(spacing: 8) {
      Icon("magnifyingglass").foregroundStyle(p.faint)
      TextField("Search clubs", text: $query).textInputAutocapitalization(.never)
    }
    .padding(.horizontal, 16).frame(minHeight: 46)
    .background(p.surface, in: Capsule())
    .overlay(Capsule().strokeBorder(p.border, lineWidth: 0.5))
    if mine == nil {
      ProgressView().padding(.top, 30)
    } else {
      if let mine, !filtered(mine).isEmpty { card("Your clubs", filtered(mine)) }
      let rest = filtered(discover.filter { c in !(mine ?? []).contains { $0.id == c.id } })
      if !rest.isEmpty { card(mine?.isEmpty == false ? "Discover" : "Find your club", rest) }
    }
  }

  private func card(_ title: String, _ clubs: [Club]) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(title).font(.footnote.weight(.medium)).foregroundStyle(p.muted).padding(.leading, 4)
      VStack(spacing: 0) {
        ForEach(Array(clubs.enumerated()), id: \.element.id) { i, c in
          NavigationLink(value: c) { row(c) }.buttonStyle(.plain)
          if i < clubs.count - 1 { Divider().overlay(p.border).padding(.leading, 70) }
        }
      }
      .background(p.surface, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
    }
  }

  private func filtered(_ list: [Club]) -> [Club] {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    return q.isEmpty ? list : list.filter { $0.name.lowercased().contains(q) || $0.field.lowercased().contains(q) }
  }

  private func row(_ c: Club) -> some View {
    HStack(spacing: 12) {
      ClubMark(name: c.name, size: 44)
      VStack(alignment: .leading, spacing: 2) {
        Text(c.name).font(.body.weight(.medium)).foregroundStyle(p.text).lineLimit(1)
        Text("\(c.memberCount) member\(c.memberCount == 1 ? "" : "s")\(c.field.isEmpty ? "" : " · \(c.field)")").font(.caption).foregroundStyle(p.muted).lineLimit(1)
      }
      Spacer(minLength: 8)
      Icon("chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(p.faint)
    }
    .padding(.horizontal, 14).padding(.vertical, 12)
    .contentShape(Rectangle())
  }

  private func load() async {
    guard let me = session.userId else { return }
    async let m = API.myClubs(me: me)
    async let d = API.discoverClubs()
    async let upcoming = API.upcomingEvents()
    async let attendance = API.goingTo(me: me)
    mine = (try? await m) ?? []
    discover = (try? await d) ?? []
    events = (try? await upcoming) ?? events ?? []
    going = await attendance
  }
}

/// The top of Clubs: how many you're in as the balance, their marks overlapping beside it, this week's
/// events, and Clubs / Events as the hero's two buttons.
private struct ClubsHero: View {
  let mine: [Club]?
  let eventsThisWeek: Int
  @Binding var section: ClubsView.Section
  @Environment(\.palette) private var p

  var body: some View {
    let n = mine?.count ?? 0
    ForgeHero(eyebrow: "Where you meet", title: "Groups") { EmptyView() } content: {
      VStack(alignment: .leading, spacing: 0) {
        Text(n == 1 ? "Your club" : "Your clubs").font(.footnote).foregroundStyle(p.muted)
        HStack(alignment: .center) {
          BalanceNumber(value: n)
          Spacer(minLength: 12)
          HStack(spacing: -12) {
            ForEach(Array((mine ?? []).prefix(4).enumerated()), id: \.element.id) { i, c in
              ClubMark(name: c.name, size: 46).overlay(RoundedRectangle(cornerRadius: 46 * 0.3, style: .continuous).strokeBorder(p.surface, lineWidth: 2.5)).zIndex(Double(-i))
            }
          }
        }
        .padding(.top, 6)
        Text(eventsThisWeek == 1 ? "1 event this week" : "\(eventsThisWeek) events this week").font(.footnote).foregroundStyle(p.faint).padding(.top, 8)
        HStack(spacing: 8) {
          ForEach(ClubsView.Section.allCases, id: \.self) { s in
            Button(s.rawValue) { section = s }
              .buttonStyle(SegmentButtonStyle(on: section == s))
              .accessibilityAddTraits(section == s ? .isSelected : [])
          }
        }
        .sensoryFeedback(.selection, trigger: section)
        .padding(.top, 14)
      }
      .padding(.horizontal, 20).padding(.vertical, 18)
    }
  }
}

/// The hero's switch: the place you're on in ink, the other a quiet pill.
// (Drawn here rather than by calling InkButtonStyle/PillButtonStyle's makeBody: a style made by hand
// isn't given the environment, so it would read the light palette in dark mode.)
struct SegmentButtonStyle: ButtonStyle {
  var on: Bool
  @Environment(\.palette) private var p
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.subheadline.weight(.medium))
      .padding(.horizontal, 16).frame(minHeight: 44)
      .foregroundStyle(on ? p.onAccent : p.text)
      .background(on ? p.accent : configuration.isPressed ? p.surface2 : p.surface, in: Capsule())
      .overlay(Capsule().strokeBorder(on ? .clear : p.border, lineWidth: 1))
      .opacity(on && configuration.isPressed ? 0.85 : 1)
      .animation(.snappy(duration: 0.15), value: configuration.isPressed)
      .animation(.snappy(duration: 0.2), value: on)
  }
}

/// A club's mark: a small piece of the forge, dark and lit from below, with its initial in the band's
/// light (the same in clubs, chats and search).
struct ClubMark: View {
  var name: String
  var size: CGFloat = 40
  var body: some View {
    Text(String(name.prefix(1)).uppercased())
      .font(.system(size: size * 0.42, weight: .light))
      .foregroundStyle(ForgeTone.title)
      .frame(width: size, height: size)
      .background {
        ZStack {
          LinearGradient(colors: [Color(hex: 0x100A07), Color(hex: 0x1C110B), Color(hex: 0x3B1A0B)], startPoint: .top, endPoint: .bottom)
          EllipticalGradient(colors: [Color(red: 1, green: 0.52, blue: 0.17).opacity(0.75), .clear], center: UnitPoint(x: 0.7, y: 1.15), startRadiusFraction: 0, endRadiusFraction: 0.75)
        }
      }
      .clipShape(RoundedRectangle(cornerRadius: size * 0.3, style: .continuous))
      .accessibilityHidden(true)
  }
}

struct ClubView: View {
  let club: Club
  @Environment(Session.self) private var session
  @Environment(\.palette) private var p
  @State private var feed = FeedStore()
  @State private var posts: [Post]?
  @State private var role: String?
  @State private var requested = false
  @State private var working = false
  @State private var error: String?
  @State private var chat: ChatRoute?
  @State private var newTeam = false

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 14) {
        // The club under the forge (BRA-91): its field, name and members on the band, then what you do here.
        ForgeHero(eyebrow: club.field.isEmpty ? "Club" : club.field, title: club.name,
                  sub: "\(club.memberCount) member\(club.memberCount == 1 ? "" : "s") · \(club.isPublic ? "Public" : "Approval to join")") {
          ClubMark(name: club.name, size: 52).overlay(RoundedRectangle(cornerRadius: 52 * 0.3, style: .continuous).strokeBorder(Color(hex: 0xFFBE8C).opacity(0.4), lineWidth: 1))
        } content: {
          VStack(alignment: .leading, spacing: 12) {
            if !club.about.isEmpty { Text(club.about).font(.subheadline).foregroundStyle(p.text2) }
            joinButton
            if let error { Text(error).font(.footnote).foregroundStyle(p.danger) }
          }
          .padding(.horizontal, 20).padding(.vertical, 18)
        }
        Text("Posts").font(.footnote.weight(.medium)).foregroundStyle(p.muted).padding(.top, 6).padding(.leading, 4)
        if posts == nil { ProgressView().frame(maxWidth: .infinity) }
        if posts?.isEmpty == true { EmptyState(icon: "text.bubble", title: "No posts yet", message: role == nil ? "Join to see and share what members are building." : "Share the first update.") }
        ForEach(feed.items) { item in
          PostCard(item: item, store: feed)
        }
      }
      .padding(16)
    }
    .background(p.bg)
    .navigationBarTitleDisplayMode(.inline)
    .navigationDestination(for: Post.self) { PostDetailView(post: $0, feed: feed) }
    .navigationDestination(item: $chat) { GroupThreadView(route: $0) }
    .sheet(isPresented: $newTeam) { NewTeamChatView(club: club) { route in chat = route } }
    .task {
      await load()
      #if DEBUG
      if ProcessInfo.processInfo.environment["FORGE_TEST_NEW_TEAM"] != nil { newTeam = true }
      #endif
    }
  }

  private func openChat() async {
    working = true; error = nil
    defer { working = false }
    do { chat = ChatRoute(id: try await API.openClubChat(club.id), title: club.name, kind: "club", communityId: club.id) }
    catch { self.error = friendly(error) }
  }

  @ViewBuilder private var joinButton: some View {
    if let role {
      Label(role == "member" ? "You're a member" : "You're \(role == "admin" ? "an" : "a") \(role)", icon: "checkmark.circle.fill")
        .font(.footnote.weight(.medium)).foregroundStyle(p.ok)
      HStack(spacing: 8) {
        Button { Task { await openChat() } } label: { Label("Club chat", icon: "bubble.left.and.bubble.right") }
          .buttonStyle(InkButtonStyle())
        Button { newTeam = true } label: { Label("Team chat", icon: "person.2.badge.plus") }
          .buttonStyle(PillButtonStyle())
      }
      .disabled(working)
      if API.isOfficer(role) {
        // Officers verify what members ask the club to sign (the web's Manage → Verify).
        NavigationLink { VerifyQueueView(club: club) } label: {
          HStack { Label("To verify", icon: "checkmark.shield").font(.body.weight(.semibold)); Spacer(); Icon("chevron.right").font(.footnote).foregroundStyle(p.faint) }
            .foregroundStyle(p.text).padding(.horizontal, 16).frame(minHeight: 50)
            .background(p.surface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
        }
        .buttonStyle(.plain)
      }
    } else if requested {
      Label("Request sent", icon: "clock").font(.subheadline.weight(.medium)).foregroundStyle(p.muted)
    } else {
      Button { Task { await join() } } label: { Text(club.isPublic ? "Join club" : "Ask to join") }
        .buttonStyle(InkButtonStyle())
        .disabled(working)
    }
  }

  private func load() async {
    guard let me = session.userId else { return }
    role = await API.role(in: club.id, me: me)
    do {
      let list = try await API.clubPosts(club.id)
      await feed.show(list, me: me)
      posts = list
    } catch { posts = [] }
  }

  private func join() async {
    guard let me = session.userId else { return }
    working = true; error = nil
    defer { working = false }
    do {
      try await API.join(club, me: me)
      if club.isPublic { role = "member"; await load() } else { requested = true }
    } catch { self.error = friendly(error) }
  }
}
