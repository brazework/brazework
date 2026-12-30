import SwiftUI

// The top of Home: the forge with your record glowing in it, how many results people have signed, and the one
// box where everything starts. It fills the first half of the phone and turns as you scroll past it.
struct HomeHero: View {
  var name: String
  var balance: RecordBalance?
  var film: ScrollFilm
  var unreadAlerts: Int
  var alerts: () -> Void
  var search: () -> Void
  var me: Profile? = nil
  var openProfile: () -> Void = {}
  var editProfile: () -> Void = {}
  var settings: () -> Void = {}
  @Environment(AppNav.self) private var nav

  var body: some View {
    let total = balance?.total ?? 0, waiting = balance?.waiting ?? 0
    ForgeScene(film: film, height: 470) {
      ForgeBrain(lit: total, film: film).frame(height: 300).padding(.top, 54)
    } content: {
      VStack(alignment: .leading, spacing: 0) {
        HStack(spacing: 8) {
          // You: your profile, editing it, and Settings, one tap from Home (the web's profile menu).
          Menu {
            Button(action: openProfile) { Label("View your profile", icon: "person.crop.circle") }
            Button(action: editProfile) { Label("Edit profile", icon: "pencil") }
            Button(action: settings) { Label("Settings", icon: "gearshape") }
          } label: {
            Avatar(first: me?.firstName ?? "", last: me?.lastName ?? "", path: me?.avatarPath, size: 40)
          }
          .accessibilityLabel("You: profile and settings")
          Spacer()
          BandButton(icon: "magnifyingglass", label: "Search", action: search)
          BandButton(icon: unreadAlerts > 0 ? "bell.badge" : "bell", label: unreadAlerts > 0 ? "Alerts, \(unreadAlerts) new" : "Alerts", dot: unreadAlerts > 0, action: alerts)
        }
        Spacer(minLength: 230)
        Text(Self.greeting(name)).font(.subheadline).foregroundStyle(ForgeTone.sub)
        Button { nav.show(.me) } label: {
          HStack(alignment: .firstTextBaseline, spacing: 10) {
            Text(total, format: .number).font(.system(size: 68, weight: .light)).tracking(-3.5).monospacedDigit()
              .contentTransition(.numericText(value: Double(total)))
            Text(total == 1 ? "result signed" : "results signed").font(.system(size: 21, weight: .light)).tracking(-0.5)
          }
          .foregroundStyle(ForgeTone.title)
          .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityHint("Opens your record")
        Text(total == 0 && waiting == 0 ? "Each one someone signs lights up a place here." : waiting > 0 ? "\(waiting) waiting for a signature" : "Nothing waiting to be signed")
          .font(.footnote).foregroundStyle(waiting > 0 ? Color(hex: 0xFBBF24) : ForgeTone.sub.opacity(0.8))
        TorchBox().padding(.top, 20)
      }
      .padding(.horizontal, 20).padding(.top, 6)
    }
  }

  static func greeting(_ name: String, now: Date = .now) -> String {
    let h = Calendar.current.component(.hour, from: now)
    let part = h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"
    return name.isEmpty ? part : "\(part), \(name)"
  }
}

/// The one box: say what you did, and Torch turns it into something someone can sign.
struct TorchBox: View {
  var prompt = "What did you do?"
  @Environment(AppNav.self) private var nav
  @Environment(\.palette) private var p
  var body: some View {
    Button { nav.torch = TorchStart() } label: {
      HStack(spacing: 12) {
        EmberOrb(size: 34, mood: .idle)
        Text(prompt).font(.system(size: 18)).tracking(-0.2).foregroundStyle(p.muted)
        Spacer(minLength: 0)
        Icon("arrow.up").font(.system(size: 16, weight: .semibold)).foregroundStyle(p.onAccent).frame(width: 40, height: 40).background(p.accent, in: Circle())
      }
      .padding(.leading, 14).padding(.trailing, 10).frame(height: 62)
      .background(p.surface, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
      .shadow(color: Color(hex: 0xFF7A2F).opacity(0.22), radius: 26, y: 8)
    }
    .buttonStyle(PressStyle())
    .accessibilityLabel("Tell Torch what you did")
    .accessibilityIdentifier("torch-box")
  }
}

/// This week's events from your clubs and beyond, with I'm going in place.
struct WeekEvents: View {
  var events: [ForgeEvent]
  var going: Set<String>
  var toggle: (ForgeEvent) -> Void
  @Environment(\.palette) private var p

  var body: some View {
    VStack(spacing: 0) {
      ForEach(Array(events.enumerated()), id: \.element.id) { i, e in
        HStack(spacing: 12) {
          VStack(spacing: 0) {
            Text(e.startsAt.formatted(.dateTime.weekday(.abbreviated)).uppercased()).font(.caption2.weight(.semibold)).foregroundStyle(p.brand)
            Text(e.startsAt.formatted(.dateTime.day())).font(.title3).foregroundStyle(p.text)
          }
          .frame(width: 40)
          NavigationLink(value: e) {
            VStack(alignment: .leading, spacing: 2) {
              Text(e.title).font(.subheadline.weight(.medium)).foregroundStyle(p.text).lineLimit(1)
              Text([e.host, e.startsAt.formatted(date: .omitted, time: .shortened), e.rsvpCount > 0 ? "\(e.rsvpCount) going" : ""].filter { !$0.isEmpty }.joined(separator: " · "))
                .font(.caption).foregroundStyle(p.muted).lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
          }
          .buttonStyle(.plain)
          Button { toggle(e) } label: {
            Text(going.contains(e.id) ? "Going" : "RSVP").font(.footnote.weight(.medium))
              .foregroundStyle(going.contains(e.id) ? p.ok : p.text)
              .padding(.horizontal, 12).frame(minHeight: 32)
              .background(going.contains(e.id) ? p.ok.opacity(0.1) : p.surface2, in: Capsule())
          }
          .buttonStyle(.plain)
          .sensoryFeedback(.success, trigger: going.contains(e.id)) { _, new in new }
          .accessibilityLabel(going.contains(e.id) ? "Going to \(e.title). Tap to cancel." : "RSVP to \(e.title)")
        }
        .padding(.vertical, 11)
        if i < events.count - 1 { Divider().overlay(p.border) }
      }
    }
    .padding(.horizontal, 16).padding(.vertical, 4)
    .background(p.surface, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
    .accessibilityElement(children: .contain).accessibilityLabel("Events this week")
  }

  /// Events that start before next Monday (the app's weeks run Monday to Sunday, UTC).
  static func thisWeek(_ all: [ForgeEvent], now: Date = .now) -> [ForgeEvent] {
    let end = WeekLogic.weekStart(now).addingTimeInterval(7 * 86_400)
    return all.filter { $0.startsAt < end }
  }
}
