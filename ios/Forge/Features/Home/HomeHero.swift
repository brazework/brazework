import SwiftUI

// The top of Home (BRA-86): the full forge with today's date and a greeting, the bell and search on
// the band, and under the seam your record as a balance with what you do here: log a result, ask
// someone to sign. Then what brings you back each day: your streak, what's waiting, and this week.
struct HomeHero: View {
  var name: String
  var balance: RecordBalance?
  var unreadAlerts: Int
  var alerts: () -> Void
  var search: () -> Void
  var logResult: () -> Void
  var askToSign: () -> Void
  var me: Profile? = nil
  var openProfile: () -> Void = {}
  var editProfile: () -> Void = {}
  var settings: () -> Void = {}
  @Environment(\.palette) private var p

  var body: some View {
    ForgeHero(eyebrow: Self.today(), title: Self.greeting(name), calm: false) {
      HStack(spacing: 6) {
        BandButton(icon: "magnifyingglass", label: "Search", action: search)
        BandButton(icon: unreadAlerts > 0 ? "bell.badge" : "bell", label: unreadAlerts > 0 ? "Alerts, \(unreadAlerts) new" : "Alerts", dot: unreadAlerts > 0, action: alerts)
        // You: your profile, editing it, and Settings, one tap from Home (the web's profile menu).
        Menu {
          Button(action: openProfile) { Label("View your profile", icon: "person.crop.circle") }
          Button(action: editProfile) { Label("Edit profile", icon: "pencil") }
          Button(action: settings) { Label("Settings", icon: "gearshape") }
        } label: {
          Avatar(first: me?.firstName ?? "", last: me?.lastName ?? "", path: me?.avatarPath, size: 44)
            .overlay(Circle().strokeBorder(Color(hex: 0xFFBE8C).opacity(0.5), lineWidth: 2))
        }
        .accessibilityLabel("You: profile and settings")
      }
    } content: {
      VStack(alignment: .leading, spacing: 0) {
        if let balance {
          RecordLine(balance: balance)
        } else {
          // Holds the hero's height while the record loads, so nothing jumps when it arrives.
          VStack(alignment: .leading, spacing: 10) {
            Capsule().fill(p.surface2).frame(width: 170, height: 10)
            Capsule().fill(p.surface2).frame(width: 64, height: 44)
            Capsule().fill(p.surface2).frame(width: 150, height: 10)
          }
          .padding(.horizontal, 20).padding(.top, 18).frame(height: 268, alignment: .top)
          .accessibilityHidden(true)
        }
        HStack(spacing: 8) {
          Button("Log a result", action: logResult).buttonStyle(InkButtonStyle())
          Button("Ask to sign", action: askToSign).buttonStyle(PillButtonStyle())
        }
        .padding(.horizontal, 20).padding(.top, 14).padding(.bottom, 18)
      }
    }
  }

  static func greeting(_ name: String, now: Date = .now) -> String {
    let h = Calendar.current.component(.hour, from: now)
    let part = h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"
    return name.isEmpty ? part : "\(part), \(name)"
  }

  static func today(_ now: Date = .now) -> String { now.formatted(.dateTime.weekday(.wide).month(.wide).day()) }
}

/// What brings you back: weeks in a row with something signed, what's waiting, and this week's events.
struct HomeHooks: View {
  var balance: RecordBalance
  var eventsThisWeek: Int
  var showEvents: () -> Void
  @Environment(\.palette) private var p

  var body: some View {
    HStack(spacing: 8) {
      FactTile(label: "Streak", value: "\(balance.streak)", unit: balance.streak == 1 ? "week" : "weeks") {
        HStack(spacing: 3) {
          ForEach(Array(balance.weeks.suffix(5).enumerated()), id: \.offset) { _, w in
            Capsule().fill(w.signed > 0 ? p.brand : p.border).frame(width: 12, height: 5)
          }
        }
        .padding(.top, 4)
      }
      FactTile(label: "Waiting", value: "\(balance.waiting)", tone: balance.waiting > 0 ? p.wait : nil) {
        Text("to be signed").font(.caption2).foregroundStyle(p.faint)
      }
      Button(action: showEvents) {
        FactTile(label: "This week", value: "\(eventsThisWeek)") {
          Text(eventsThisWeek == 1 ? "event" : "events").font(.caption2).foregroundStyle(p.faint)
        }
      }
      .buttonStyle(.plain)
      .accessibilityHint("Shows this week's events")
    }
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
