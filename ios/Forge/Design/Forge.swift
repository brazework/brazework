import SwiftUI

// The forge (BRA-86): the top of every main place, as on the web (web/src/components/app/page-hero.tsx,
// globals.css .forge-band / .forge-calm). A dark band lit from below where the place's name sits, the
// fire's heat breathing under it, a few sparks rising, and the weld seam along its foot; under the seam,
// paper with the place's balance in large light type. The band is dark in light and dark mode alike.

enum ForgeTone {
  /// The forge at night: the website's one dark, and this app's ground in dark mode.
  static let ground = Color(hex: 0x0B0705)
  static let ember = Color(hex: 0xFF8A3D)
  static let seam = Color(hex: 0xFFD7A8)
  static let title = Color(hex: 0xFFF8F1)
  static let eyebrow = Color(hex: 0xF3C9A8)
  static let sub = Color(hex: 0xE8C3A6)
}

/// The band's fire: the web's gradients, `calm` banked lower for every place but Home.
struct ForgeFire: View {
  var calm = false
  @Environment(\.accessibilityReduceMotion) private var still

  var body: some View {
    GeometryReader { g in
      let w = g.size.width, h = g.size.height
      ZStack {
        LinearGradient(colors: calm ? [.init(hex: 0x0F0A08), .init(hex: 0x170F0B), .init(hex: 0x2A140A)] : [.init(hex: 0x100A07), .init(hex: 0x1C110B), .init(hex: 0x3B1A0B)],
                       startPoint: .top, endPoint: .bottom)
        glow(Color(red: 1, green: 0.52, blue: 0.17), at: CGPoint(x: 0.84, y: calm ? 1.32 : 1.18), size: CGSize(width: w * 1.2, height: h * 1.8), opacity: calm ? 0.62 : 0.9)
        glow(Color(red: 0.84, green: 0.28, blue: 0.09), at: CGPoint(x: 0.2, y: calm ? 1.38 : 1.25), size: CGSize(width: w, height: h * 1.6), opacity: calm ? 0.5 : 0.8)
        glow(Color(red: 1, green: 0.85, blue: 0.61), at: CGPoint(x: 0.55, y: calm ? 1.24 : 1.1), size: CGSize(width: w * 0.6, height: h), opacity: calm ? 0.4 : 0.75)
        if !still { Heat(calm: calm) }
      }
      .frame(width: w, height: h)
    }
  }

  // A soft pool of light that fades to nothing at its own edge (an ellipse, as the web's radial-gradients).
  private func glow(_ c: Color, at p: CGPoint, size: CGSize, opacity: Double) -> some View {
    GeometryReader { g in
      Rectangle().fill(EllipticalGradient(colors: [c.opacity(opacity), c.opacity(opacity * 0.35), c.opacity(0)], center: .center, startRadiusFraction: 0, endRadiusFraction: 0.5))
        .frame(width: size.width, height: size.height)
        .position(x: g.size.width * p.x, y: g.size.height * p.y)
    }
  }
}

/// The fire's breath and its sparks, drawn each frame while on screen (TimelineView pauses off screen).
private struct Heat: View {
  var calm: Bool
  // x (0–1), drift (pt), period (s), delay (s): the web's SPARKS.
  private static let sparks: [(Double, Double, Double, Double)] = [(0.12, 10, 5.6, 0.4), (0.34, -12, 6.6, 2.2), (0.57, 14, 5.2, 1.1), (0.78, -10, 6.2, 3.3), (0.91, 8, 5.8, 0.2)]

  var body: some View {
    TimelineView(.animation(minimumInterval: 1 / 30)) { tl in
      let t = tl.date.timeIntervalSinceReferenceDate
      Canvas { ctx, size in
        // The heat swells and settles every 5.5 s.
        let breath = 0.5 - 0.5 * cos(t / 5.5 * 2 * .pi)
        let r = CGRect(x: -size.width * 0.1, y: size.height * (0.55 + 0.04 * breath), width: size.width * 1.2, height: size.height * 0.9)
        ctx.opacity = (calm ? 0.7 : 1) * (0.5 - 0.22 * breath)
        ctx.fill(Rectangle().path(in: CGRect(origin: .zero, size: size)), with: .radialGradient(Gradient(colors: [Color(red: 1, green: 0.59, blue: 0.27), .clear]), center: CGPoint(x: r.midX, y: r.maxY), startRadius: 0, endRadius: r.height))
        ctx.opacity = 1
        let rise = calm ? 88.0 : 136.0
        for (x, dx, period, delay) in Self.sparks.prefix(calm ? 3 : 5) {
          let k = ((t + delay).truncatingRemainder(dividingBy: period)) / period
          let alpha = k < 0.12 ? k / 0.12 : k < 0.7 ? 1 - (k - 0.12) * 0.5 : 0.7 * (1 - (k - 0.7) / 0.3)
          let p = CGPoint(x: size.width * x + dx * k, y: size.height + 4 - rise * k)
          let s = 3 * (1 - 0.6 * k)
          ctx.opacity = alpha
          ctx.fill(Circle().path(in: CGRect(x: p.x - s * 2, y: p.y - s * 2, width: s * 4, height: s * 4)), with: .color(Color(red: 1, green: 0.55, blue: 0.2).opacity(0.35)))
          ctx.fill(Circle().path(in: CGRect(x: p.x - s / 2, y: p.y - s / 2, width: s, height: s)), with: .color(Color(hex: 0xFFD9A6)))
        }
      }
    }
    .allowsHitTesting(false)
  }
}

/// The weld seam: a bright line with a glow where the fire meets the record.
struct WeldSeam: View {
  var body: some View {
    LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: Color(hex: 0xFFB068).opacity(0.55), location: 0.2), .init(color: ForgeTone.seam, location: 0.55), .init(color: Color(hex: 0xFFB068).opacity(0.55), location: 0.85), .init(color: .clear, location: 1)],
                   startPoint: .leading, endPoint: .trailing)
      .frame(height: 1)
      .shadow(color: Color(hex: 0xFF9646).opacity(0.6), radius: 6)
      .accessibilityHidden(true)
  }
}

/// A place's top: the dark forge edge to edge with its title, then what's in the place on one card.
struct ForgeHero<Trailing: View, Content: View>: View {
  var eyebrow: String?
  var title: String
  var sub: String?
  var calm = true
  @ViewBuilder var trailing: Trailing
  @ViewBuilder var content: Content
  @Environment(\.palette) private var p
  @Environment(\.placeParts) private var parts
  @State private var film = ScrollFilm()

  var body: some View {
    VStack(spacing: 14) {
      ForgeScene(film: film, height: 120, embers: 0) { EmptyView() } content: {
        VStack(alignment: .leading, spacing: 18) {
          if parts == .record { RecordParts() } else if parts == .opportunities { OpportunityParts() }
          HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
              Text(title).font(.system(size: 34, weight: .light)).tracking(-1.2).foregroundStyle(ForgeTone.title)
                .lineLimit(2).minimumScaleFactor(0.7).accessibilityAddTraits(.isHeader)
              if let sub = sub ?? eyebrow { Text(sub).font(.subheadline).foregroundStyle(ForgeTone.sub) }
            }
            Spacer(minLength: 0)
            trailing
          }
        }
        .padding(.horizontal, 20).padding(.top, 4).padding(.bottom, 20)
        .frame(maxWidth: .infinity, alignment: .leading)
      }
      .padding(.horizontal, -16)
      content
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(p.surface, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
    }
  }
}

private struct PlacePartsKey: EnvironmentKey { static let defaultValue: Place? = nil }
extension EnvironmentValues {
  /// The parts of this place, shown above its title (Results and Projects; For you, Groups and Chats).
  var placeParts: Place? { get { self[PlacePartsKey.self] } set { self[PlacePartsKey.self] = newValue } }
}

/// A round glass button on the band (the bell, search).
struct BandButton: View {
  var icon: String
  var label: String
  var dot = false
  var action: () -> Void
  var body: some View {
    Button(action: action) {
      Icon(icon).font(.system(size: 17, weight: .medium)).foregroundStyle(ForgeTone.title)
        .frame(width: 44, height: 44)
        .background(.white.opacity(0.08), in: Circle())
        .overlay(Circle().strokeBorder(Color(hex: 0xFFAA6E).opacity(0.3), lineWidth: 0.75))
        .overlay(alignment: .topTrailing) {
          if dot { Circle().fill(ForgeTone.ember).frame(width: 8, height: 8).overlay(Circle().stroke(Color(hex: 0x1A100B), lineWidth: 2)).offset(x: -10, y: 9) }
        }
    }
    .buttonStyle(.plain)
    .accessibilityLabel(label)
  }
}

/// The balance: one number in large light type; digits are monospaced so nothing moves as it changes.
struct BalanceNumber: View {
  var value: Int
  var tone: Color? = nil
  @Environment(\.palette) private var p
  var body: some View {
    Text(value, format: .number)
      .font(.system(size: 60, weight: .light)).tracking(-3)
      .monospacedDigit()
      .foregroundStyle(tone ?? p.text)
      .contentTransition(.numericText(value: Double(value)))
      .lineLimit(1).minimumScaleFactor(0.6)
  }
}

// The buttons under the seam: one ink, the rest quiet pills (the web's heroInk, heroPill).
struct InkButtonStyle: ButtonStyle {
  @Environment(\.palette) private var p
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.subheadline.weight(.medium))
      .padding(.horizontal, 16).frame(minHeight: 44)
      .foregroundStyle(p.onAccent)
      .background(p.accent, in: Capsule())
      .scaleEffect(configuration.isPressed ? 0.97 : 1)
      .opacity(configuration.isPressed ? 0.85 : 1)
      .animation(.snappy(duration: 0.15), value: configuration.isPressed)
  }
}

struct PillButtonStyle: ButtonStyle {
  @Environment(\.palette) private var p
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.subheadline.weight(.medium))
      .padding(.horizontal, 16).frame(minHeight: 44)
      .foregroundStyle(p.text)
      .background(configuration.isPressed ? p.surface2 : p.surface, in: Capsule())
      .overlay(Capsule().strokeBorder(p.border, lineWidth: 1))
      .animation(.snappy(duration: 0.15), value: configuration.isPressed)
  }
}

/// A small card for one fact (the streak, what's waiting, this week).
struct FactTile<Mark: View>: View {
  var label: String
  var value: String
  var unit: String = ""
  var tone: Color? = nil
  @ViewBuilder var mark: Mark
  @Environment(\.palette) private var p

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(label).font(.caption).foregroundStyle(p.muted)
      HStack(alignment: .firstTextBaseline, spacing: 3) {
        Text(value).font(.system(size: 26, weight: .light)).tracking(-1).monospacedDigit().foregroundStyle(tone ?? p.text)
        if !unit.isEmpty { Text(unit).font(.footnote).foregroundStyle(p.muted) }
      }
      mark
    }
    .padding(12)
    .frame(maxWidth: .infinity, minHeight: 92, alignment: .topLeading)
    .background(p.surface, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("\(label): \(value) \(unit)")
  }
}
