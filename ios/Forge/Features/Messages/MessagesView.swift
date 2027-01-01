import SwiftUI
import Supabase

struct MessagesView: View {
  @Environment(Session.self) private var session
  @Environment(\.palette) private var p
  @State private var store = InboxStore()
  @State private var chats: [GroupChat] = []
  @State private var path = NavigationPath()

  var body: some View {
    NavigationStack(path: $path) {
      // The Inbox under the forge (BRA-91): what's unread as the balance, then requests, club and event
      // chats, and direct messages, each as a card.
      ScrollView {
        VStack(spacing: 14) {
          let requests = (store.items ?? []).filter(\.isRequestToMe)
          let direct = (store.items ?? []).filter { !$0.isRequestToMe }
          InboxHero(unread: (store.items ?? []).filter(\.unread).count + chats.filter(\.unread).count, requests: requests.count, chats: chats.count, people: direct.count)
            .environment(\.placeParts, .opportunities)
          if store.items == nil { ProgressView().padding(.top, 30) }
          else if store.items?.isEmpty == true && chats.isEmpty { EmptyState(icon: "bubble.left.and.bubble.right", title: "No messages yet", message: "Message someone from their profile. People you don't know land in Requests.") }
          if !requests.isEmpty { card("Requests", requests.map { AnyView(row($0)) }) }
          if !chats.isEmpty { card("Clubs and events", chats.map { AnyView(chatRow($0)) }) }
          if !direct.isEmpty { card("Direct", direct.map { AnyView(row($0)) }) }
        }
        .padding(.horizontal, 16).padding(.bottom, 24)
      }
      .background(p.bg)
      .placeRoot()
      .toolbarVisibility(.hidden, for: .navigationBar)
      .navigationTitle("Inbox")
      .navigationDestination(for: InboxItem.self) { ThreadView(item: $0) }
      .navigationDestination(for: ChatRoute.self) { GroupThreadView(route: $0) }
      .navigationDestination(for: PersonRoute.self) { ProfileView(id: $0.id) }
      .refreshable { await reload() }
      .task {
        await reload()
        #if DEBUG
        // For screenshots: FORGE_TEST_CHAT=<club id> opens that club's chat.
        if let club = ProcessInfo.processInfo.environment["FORGE_TEST_CHAT"], path.isEmpty, let c = chats.first(where: { $0.kind == "club" && $0.communityId == club }) {
          path.append(ChatRoute(id: c.id, title: c.title, kind: c.kind, communityId: c.communityId))
        }
        // FORGE_TEST_DM=<first name> opens your conversation with them.
        if let who = ProcessInfo.processInfo.environment["FORGE_TEST_DM"], path.isEmpty, let d = store.items?.first(where: { $0.name.hasPrefix(who) }) {
          path.append(d)
        }
        #endif
      }
      // Fallback while open: Realtime handles it where it's set up.
      .task { while !Task.isCancelled { try? await Task.sleep(for: .seconds(15)); await reload() } }
    }
  }

  private func reload() async {
    guard let me = session.userId else { return }
    async let dms: Void = store.load(me: me)
    chats = (try? await API.myChats()) ?? chats
    await dms
    await session.refreshBadges()
  }

  private func card(_ title: String, _ rows: [AnyView]) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(title).font(.footnote.weight(.medium)).foregroundStyle(p.muted).padding(.leading, 4)
      VStack(spacing: 0) {
        ForEach(rows.indices, id: \.self) { i in
          rows[i].padding(.horizontal, 14).padding(.vertical, 8)
          if i < rows.count - 1 { Divider().overlay(p.border).padding(.leading, 74) }
        }
      }
      .background(p.surface, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
    }
  }

  private func chatRow(_ c: GroupChat) -> some View {
    NavigationLink(value: ChatRoute(id: c.id, title: c.title, kind: c.kind, communityId: c.communityId)) {
      HStack(spacing: 12) {
        ClubMark(name: c.title, size: 48)
          .overlay(alignment: .bottomTrailing) {
            Icon(c.kind == "event" ? "calendar" : c.kind == "team" ? "person.2.fill" : "person.3.fill").font(.system(size: 9, weight: .semibold)).foregroundStyle(p.text)
              .frame(width: 20, height: 20).background(p.surface, in: Circle()).overlay(Circle().strokeBorder(p.border, lineWidth: 0.5)).offset(x: 4, y: 4)
          }
          .accessibilityHidden(true)
        VStack(alignment: .leading, spacing: 3) {
          HStack {
            Text(c.title).font(.body.weight(c.unread ? .semibold : .medium)).foregroundStyle(p.text).lineLimit(1)
            Spacer()
            if let at = c.lastAt { Text(timeAgo(at)).font(.caption).foregroundStyle(p.faint) }
          }
          Text(c.preview).font(.subheadline).foregroundStyle(c.unread ? p.text2 : p.muted).lineLimit(2)
        }
        if c.unread { Circle().fill(p.brand).frame(width: 9, height: 9).accessibilityLabel("Unread") }
      }
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }

  private func row(_ i: InboxItem) -> some View {
    NavigationLink(value: i) {
      HStack(spacing: 12) {
        Avatar(first: i.name.components(separatedBy: " ").first ?? "", last: i.name.components(separatedBy: " ").dropFirst().first ?? "", size: 48)
        VStack(alignment: .leading, spacing: 3) {
          HStack {
            Text(i.name.isEmpty ? "Brazework member" : i.name).font(.body.weight(i.unread ? .semibold : .medium)).foregroundStyle(p.text).lineLimit(1)
            Spacer()
            if let at = i.at { Text(timeAgo(at)).font(.caption).foregroundStyle(p.faint) }
          }
          Text(i.preview.isEmpty ? "No messages yet" : i.preview).font(.subheadline).foregroundStyle(i.unread ? p.text2 : p.muted).lineLimit(2)
        }
        if i.unread { Circle().fill(p.brand).frame(width: 9, height: 9).accessibilityLabel("Unread") }
      }
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }
}

/// The top of Inbox: unread as the balance, with requests, chats and people counted under it.
private struct InboxHero: View {
  let unread: Int, requests: Int, chats: Int, people: Int
  @Environment(\.palette) private var p
  var body: some View {
    ForgeHero(eyebrow: "Messages and requests", title: "Chats") { EmptyView() } content: {
      VStack(alignment: .leading, spacing: 6) {
        Text("Unread").font(.footnote).foregroundStyle(p.muted)
        BalanceNumber(value: unread, tone: unread > 0 ? p.text : p.faint)
        (Text("\(requests)").fontWeight(.medium).foregroundStyle(requests > 0 ? p.wait : p.text) + Text(requests == 1 ? " request · " : " requests · ")
          + Text("\(chats)").fontWeight(.medium).foregroundStyle(p.text) + Text(chats == 1 ? " club chat · " : " club chats · ")
          + Text("\(people)").fontWeight(.medium).foregroundStyle(p.text) + Text(people == 1 ? " person" : " people"))
          .font(.footnote).foregroundStyle(p.muted).padding(.top, 4)
      }
      .padding(.horizontal, 20).padding(.vertical, 18)
    }
  }
}

struct ThreadView: View {
  let item: InboxItem
  @Environment(Session.self) private var session
  @Environment(\.palette) private var p
  @State private var messages: [Message]?
  @State private var status: String
  @State private var draft = ""
  @State private var error: String?
  @State private var sending = false
  @State private var reactions = ReactionsModel(kind: "dm")
  @State private var replying: Message?
  @State private var now = Date()
  @State private var reporting: ReportTarget?

  init(item: InboxItem) { self.item = item; _status = State(initialValue: item.status) }

  private var canSend: Bool { status == "active" || item.startedByMe }

  var body: some View {
    ScrollViewReader { proxy in
      ScrollView {
        LazyVStack(spacing: 6) {
          if messages == nil { ProgressView().padding(.top, 40) }
          ForEach(messages ?? []) { m in bubble(m).id(m.id) }
        }
        .padding(.horizontal, 12).padding(.vertical, 12)
      }
      .defaultScrollAnchor(.bottom)
      .onChange(of: messages?.last?.id) { _, id in if let id { withAnimation(.snappy) { proxy.scrollTo(id, anchor: .bottom) } } }
    }
    .background(p.bg)
    .navigationTitle(item.name.isEmpty ? "Message" : item.name)
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      // Who you're talking to: their face and name, a tap from their profile.
      ToolbarItem(placement: .principal) {
        NavigationLink(value: PersonRoute(id: item.otherId)) {
          HStack(spacing: 8) {
            Avatar(first: item.name.components(separatedBy: " ").first ?? "", last: item.name.components(separatedBy: " ").dropFirst().first ?? "", size: 30)
            VStack(alignment: .leading, spacing: 0) {
              Text(item.name.isEmpty ? "Message" : item.name).font(.subheadline.weight(.semibold)).foregroundStyle(p.text)
              if !item.headline.isEmpty { Text(item.headline).font(.caption2).foregroundStyle(p.muted).lineLimit(1) }
            }
          }
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(item.name), view profile")
      }
    }
    .safeAreaInset(edge: .bottom) { footer }
    .task { await load(); await markRead() }
    .sheet(item: $reporting) { ReportSheet(kind: $0.kind, targetId: $0.id, title: $0.title) }
    .task { await listen() }
  }

  private func name(_ m: Message) -> String { m.senderId == session.userId ? "You" : (item.name.components(separatedBy: " ").first ?? item.name) }

  private func bubble(_ m: Message) -> some View {
    let mine = m.senderId == session.userId
    let pending = m.id.hasPrefix("pending-")
    let canUnsend = mine && !pending && now.timeIntervalSince(m.createdAt) < ChatExtras.unsendWindow
    return VStack(alignment: mine ? .trailing : .leading, spacing: 3) {
      HStack {
        if mine { Spacer(minLength: 48) }
        VStack(alignment: .leading, spacing: 6) {
          if let r = m.replyTo {
            let target = messages?.first { $0.id == r }
            ReplyQuote(name: target.map(name), text: target?.body, mine: mine)
          }
          Text(m.body).font(.body)
        }
        .foregroundStyle(mine ? p.onAccent : p.text)
        .padding(.horizontal, 14).padding(.vertical, 9)
        .background(mine ? AnyShapeStyle(p.accent) : AnyShapeStyle(p.surface2), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .opacity(pending ? 0.6 : 1)
        .contextMenu {
          if !pending {
            MessageMenu(text: m.body, onReact: { e in Task { await react(m, e) } }, onReply: { replying = m },
                        removeLabel: canUnsend ? "Unsend" : nil, onRemove: canUnsend ? { Task { await unsend(m) } } : nil,
                        onReport: mine ? nil : { reporting = ReportTarget(kind: .message, id: m.id, title: "Report message") })
          }
        }
        if !mine { Spacer(minLength: 48) }
      }
      ReactionChips(list: reactions.on(m.id), me: session.userId, mine: mine) { e in Task { await react(m, e) } }
    }
  }

  private func react(_ m: Message, _ emoji: String) async {
    guard let me = session.userId else { return }
    await reactions.toggle(m.id, emoji: emoji, me: me)
    if let e = reactions.error { error = e; reactions.error = nil }
  }

  private func unsend(_ m: Message) async {
    messages?.removeAll { $0.id == m.id }
    do { try await API.unsend(m.id) } catch { self.error = friendly(error); await load() }
  }

  @ViewBuilder private var footer: some View {
    VStack(spacing: 8) {
      if let error { Text(error).font(.caption).foregroundStyle(p.danger) }
      if status == "request" && !item.startedByMe {
        Text("\(item.name.components(separatedBy: " ").first ?? "They") wants to message you. They won't know you've read it until you accept.")
          .font(.footnote).foregroundStyle(p.muted).multilineTextAlignment(.center)
        HStack {
          Button("Decline", role: .destructive) { Task { await decline() } }.buttonStyle(.bordered).frame(maxWidth: .infinity)
          Button("Accept") { Task { await accept() } }.buttonStyle(PrimaryButtonStyle())
        }
      } else if canSend {
        if let r = replying { ReplyBar(name: name(r), text: r.body) { replying = nil } }
        HStack(alignment: .bottom, spacing: 8) {
          TextField("Message", text: $draft, axis: .vertical)
            .lineLimit(1...6)
            .padding(.horizontal, 16).padding(.vertical, 10)
            .background(p.surface, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(p.border, lineWidth: 1))
          Button { Task { await send() } } label: {
            Icon("arrow.up").font(.body.weight(.bold)).foregroundStyle(p.onAccent).frame(width: 40, height: 40).background(p.accent, in: Circle())
          }
          .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || sending)
          .accessibilityLabel("Send")
        }
      }
    }
    .padding(.horizontal, 12).padding(.vertical, 8)
    .background(.bar)
  }

  private func load() async {
    do {
      messages = try await API.messages(item.id)
      await reactions.load(messages?.map(\.id) ?? [])
      now = .now
    } catch { if messages == nil { messages = [] }; self.error = friendly(error) }
  }

  private func markRead() async {
    guard !(status == "request" && !item.startedByMe) else { return }
    await API.markRead(item.id)
    await session.refreshBadges()
  }

  // New messages arrive live (Realtime), with a short poll as the fallback.
  private func listen() async {
    let channel = supabase.channel("thread-\(item.id)-\(UUID().uuidString.prefix(6))")
    let inserts = channel.postgresChange(InsertAction.self, schema: "public", table: "messages", filter: .eq("conversation_id", value: item.id))
    try? await channel.subscribeWithError()
    await withTaskGroup(of: Void.self) { group in
      group.addTask { for await _ in inserts { await self.load(); await self.markRead() } }
      group.addTask { while !Task.isCancelled { try? await Task.sleep(for: .seconds(6)); await self.load() } }
    }
    await supabase.removeChannel(channel)
  }

  private func send() async {
    let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty, let me = session.userId else { return }
    guard text.count <= 2000 else { error = "Messages can be up to 2,000 characters."; return }
    let replyTo = replying?.id
    sending = true; error = nil; draft = ""; replying = nil
    messages = (messages ?? []) + [Message(id: "pending-\(UUID())", conversationId: item.id, senderId: me, body: text, createdAt: .now, replyTo: replyTo)]
    defer { sending = false }
    do {
      try await API.send(item.id, body: text, replyTo: replyTo)
      await load()
    } catch {
      self.error = friendly(error); draft = text
      messages?.removeAll { $0.id.hasPrefix("pending-") }
    }
  }

  private func accept() async {
    do { try await API.accept(item.id); status = "active"; await markRead() }
    catch { self.error = friendly(error) }
  }

  @Environment(\.dismiss) private var dismiss
  private func decline() async {
    do { try await API.decline(item.id); dismiss() }
    catch { self.error = friendly(error) }
  }
}
