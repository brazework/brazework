import SwiftUI

// The bar at the foot of every place: three places on one small piece of glass, and Torch beside it in its own
// circle, because it's something you do and not somewhere you go. It belongs to a place's first screen, so
// anything you open from there has the whole phone.
struct PlaceBar: View {
  @Environment(AppNav.self) private var nav
  @Environment(Session.self) private var session
  @Environment(\.palette) private var p
  @Namespace private var glass

  var body: some View {
    HStack(spacing: 10) {
      HStack(spacing: 2) {
        ForEach(Place.allCases, id: \.self) { place in item(place) }
      }
      .padding(5)
      .glassEffect(.regular.tint(p.bg.opacity(0.72)).interactive(), in: .capsule)
      Button { nav.torch = TorchStart() } label: {
        EmberOrb(size: 40, mood: .idle).frame(width: 58, height: 58).contentShape(.circle)
      }
      .buttonStyle(PressStyle())
      .glassEffect(.regular.tint(p.bg.opacity(0.72)).interactive(), in: .circle)
      .accessibilityLabel("Torch")
      .accessibilityHint("Say what you did, or ask for anything")
    }
    .frame(maxWidth: .infinity)
    .padding(.top, 6).padding(.bottom, 2)
    .sensoryFeedback(.selection, trigger: nav.place)
  }

  private func item(_ place: Place) -> some View {
    let on = nav.place == place, news = place == .opportunities && session.unreadMessages > 0
    return Button { nav.go(place) } label: {
      VStack(spacing: 3) {
        Icon(place.icon).font(.system(size: 19, weight: on ? .semibold : .regular))
          .overlay(alignment: .topTrailing) { if news { Circle().fill(ForgeTone.ember).frame(width: 7, height: 7).offset(x: 5, y: -2) } }
        Text(place.name).font(.system(size: 10.5, weight: on ? .semibold : .medium)).lineLimit(1).fixedSize()
      }
      .foregroundStyle(on ? p.text : p.muted)
      .frame(width: 84, height: 48)
      .background { if on { Capsule().fill(p.text.opacity(0.1)) } }
      .contentShape(.capsule)
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(on ? [.isSelected] : [])
    .accessibilityLabel(place.name + (news ? ", new messages" : ""))
  }
}

extension View {
  /// The first screen of a place: it carries the bar.
  func placeRoot() -> some View { safeAreaBar(edge: .bottom, spacing: 0) { PlaceBar() } }
}

/// The parts of one place, side by side under its title.
struct PartPicker<Part: Hashable & RawRepresentable>: View where Part.RawValue == String {
  var parts: [Part]
  @Binding var on: Part
  @Environment(\.palette) private var p
  var body: some View {
    ScrollView(.horizontal) {
      HStack(spacing: 22) {
        ForEach(parts, id: \.self) { part in
          Button { withAnimation(.snappy) { on = part } } label: {
            Text(part.rawValue).font(.system(size: 17, weight: on == part ? .medium : .regular)).tracking(-0.2)
              .foregroundStyle(on == part ? ForgeTone.title : ForgeTone.sub.opacity(0.6))
              .padding(.vertical, 8)
              .overlay(alignment: .bottom) { if on == part { Capsule().fill(ForgeTone.ember).frame(height: 2) } }
              .contentShape(.rect)
          }
          .buttonStyle(.plain).frame(minHeight: 44)
          .accessibilityAddTraits(on == part ? [.isSelected] : [])
        }
      }
    }
    .scrollIndicators(.hidden)
  }
}
