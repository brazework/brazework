import SwiftUI

// Your record as a brain in the forge: the website's own shape (web/src/lib/film.ts, brainPoints), drawn in
// small points of hot metal. Each signed result is one bright place on it, so an empty record is a dim
// outline and a full one glows. It turns slowly, and further as the page scrolls.
enum BrainShape {
  struct P { var x: Double, y: Double, z: Double }
  private static let lobes: [[Double]] = [
    [-0.34, 0.12, 0.2, 0.62, 0.52, 0.36], [-0.34, 0.12, -0.2, 0.62, 0.52, 0.36], [0.2, 0.22, 0.22, 0.72, 0.56, 0.38], [0.2, 0.22, -0.22, 0.72, 0.56, 0.38],
    [0.56, 0.02, 0.2, 0.46, 0.44, 0.34], [0.56, 0.02, -0.2, 0.46, 0.44, 0.34], [-0.12, -0.2, 0.34, 0.46, 0.24, 0.24], [-0.12, -0.2, -0.34, 0.46, 0.24, 0.24],
    [0.56, -0.44, 0, 0.32, 0.2, 0.36], [0.2, -0.62, 0, 0.09, 0.34, 0.09],
  ]
  private static func rand(_ i: Double) -> Double { let v = sin(i * 127.1 + 311.7) * 43758.5453; return v - v.rounded(.down) }

  static let points: [P] = make(1500)
  /// Where results light up: spread over the outside, never two in one spot.
  static let places: [P] = {
    var out: [P] = []
    for (i, q) in points.enumerated() where i % 7 == 3 && q.y > -0.45 {
      if out.allSatisfy({ ($0.x - q.x) * ($0.x - q.x) + ($0.y - q.y) * ($0.y - q.y) + ($0.z - q.z) * ($0.z - q.z) > 0.09 }) { out.append(q) }
      if out.count == 40 { break }
    }
    return out
  }()

  private static func make(_ n: Int) -> [P] {
    let sizes = lobes.map { $0[3] * $0[4] + $0[4] * $0[5] + $0[3] * $0[5] }, sum = sizes.reduce(0, +)
    var out: [P] = [], i = 0
    while out.count < n, i < n * 40 {
      i += 1
      var r = rand(Double(i) * 4.13) * sum, l = 0
      while l < lobes.count - 1, r > sizes[l] { r -= sizes[l]; l += 1 }
      let b = lobes[l], u = rand(Double(i) * 1.7) * 2 - 1, th = rand(Double(i) * 2.9) * 2 * .pi, s = (1 - u * u).squareRoot()
      let nx = s * cos(th), nz = s * sin(th), x = b[0] + nx * b[3], y = b[1] + u * b[4], z = b[2] + nz * b[5]
      let inside = lobes.enumerated().contains { j, o in
        let dx = (x - o[0]) / o[3], dy = (y - o[1]) / o[4], dz = (z - o[2]) / o[5]
        return j != l && dx * dx + dy * dy + dz * dz < 0.94
      }
      if inside { continue }
      let fold = l < 8 ? 0.028 * sin(x * 15 + sin(y * 9) * 2.2 + z * 6) : 0.012 * sin(y * 40)
      out.append(P(x: x + nx * fold, y: y + u * fold, z: z + nz * fold))
    }
    return out
  }
}

/// How far a page has scrolled, read only by the picture so the rest of the page isn't redrawn with it.
@MainActor @Observable final class ScrollFilm { var y: CGFloat = 0 }

struct ForgeBrain: View {
  /// Signed results, each a bright place.
  var lit: Int
  /// The places an answer used, brightest of all.
  var using: Set<Int> = []
  var film: ScrollFilm? = nil
  var thinking = false
  @Environment(\.accessibilityReduceMotion) private var still

  var body: some View {
    TimelineView(.animation(minimumInterval: 1 / 30, paused: still)) { tl in
      let t = still ? 0 : tl.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 6000)
      let pull = min(1, max(0, Double(film?.y ?? 0) / 420))
      Canvas { ctx, size in draw(&ctx, size, t: t, pull: still ? 0 : pull) }
    }
    .allowsHitTesting(false)
    .accessibilityElement()
    .accessibilityLabel(lit == 0 ? "Your record, still empty" : "Your record, lit by \(lit) signed \(lit == 1 ? "result" : "results")")
  }

  private func draw(_ ctx: inout GraphicsContext, _ size: CGSize, t: Double, pull: Double) {
    // It sways rather than spins, so it always reads as a brain, and scrolling turns it round.
    let turn = 0.32 * sin(t * (thinking ? 1.1 : 0.32)) - 0.35 + pull * 1.5, tilt = 0.12 + pull * 0.35
    let c = cos(turn), s = sin(turn), ct = cos(tilt), st = sin(tilt)
    let k = min(size.width / 2.5, size.height / 1.85) * (1 + pull * 0.16)
    let mid = CGPoint(x: size.width / 2, y: size.height * 0.52)
    func at(_ q: BrainShape.P) -> (p: CGPoint, z: Double, f: Double) {
      let x = q.x * c + q.z * s, z0 = -q.x * s + q.z * c, y = q.y * ct - z0 * st, z = q.y * st + z0 * ct
      let f = 3.4 / (3.4 - z)
      return (CGPoint(x: mid.x + x * k * f, y: mid.y - y * k * f), z, f)
    }
    ctx.blendMode = .plusLighter
    // The heat inside it.
    let heat = lit == 0 ? 0.16 : 0.3, breath = 1 + 0.08 * sin(t * 1.3)
    ctx.fill(Path(ellipseIn: CGRect(x: mid.x - k * 1.25, y: mid.y - k * 0.95, width: k * 2.5, height: k * 1.9)),
             with: .radialGradient(Gradient(colors: [Color(hex: 0xFF6A1F).opacity(heat * breath), Color(hex: 0xC2410C).opacity(heat * 0.35), .clear]), center: mid, startRadius: 0, endRadius: k * 0.95))
    // The surface, near points brighter than far ones: drawn in five strengths, not one by one.
    var bands = [Path](repeating: Path(), count: 5)
    for q in BrainShape.points {
      let a = at(q), near = min(1, max(0, (a.z + 0.75) / 1.5)), r = (0.45 + near * 0.85) * a.f
      bands[min(4, Int(near * 5))].addEllipse(in: CGRect(x: a.p.x - r, y: a.p.y - r, width: r * 2, height: r * 2))
    }
    let ink: [(Color, Double)] = [(Color(hex: 0x8A3413), 0.4), (Color(hex: 0xB5481B), 0.5), (Color(hex: 0xE0692F), 0.62), (Color(hex: 0xFF9A55), 0.75), (Color(hex: 0xFFC890), 0.9)]
    for (i, b) in bands.enumerated() { ctx.fill(b, with: .color(ink[i].0.opacity(ink[i].1 * (lit == 0 ? 0.55 : 1)))) }
    // Each signed result, a place still at white heat.
    for i in 0..<min(lit, BrainShape.places.count) {
      let a = at(BrainShape.places[i]), near = min(1, max(0.15, (a.z + 0.75) / 1.5)), on = using.contains(i)
      let pulse = 0.85 + 0.15 * sin(t * 1.7 + Double(i) * 1.9), r = (on ? 20.0 : 12.0) * a.f * pulse
      ctx.fill(Path(ellipseIn: CGRect(x: a.p.x - r, y: a.p.y - r, width: r * 2, height: r * 2)),
               with: .radialGradient(Gradient(colors: [Color(hex: 0xFFE9CF).opacity(0.95 * near), Color(hex: 0xFF9646).opacity(0.5 * near), .clear]), center: a.p, startRadius: 0, endRadius: r))
      let d = (on ? 3.4 : 2.3) * a.f
      ctx.fill(Path(ellipseIn: CGRect(x: a.p.x - d, y: a.p.y - d, width: d * 2, height: d * 2)), with: .color(Color(hex: 0xFFF8F1).opacity(near)))
    }
  }
}

/// The dark top every place opens on, edge to edge and up behind the clock, melting into the page with no line
/// where it ends (as on the website). `picture` sits behind the words and moves slower than they do.
struct ForgeScene<Picture: View, Content: View>: View {
  var film: ScrollFilm
  var height: CGFloat
  var embers = 16
  @ViewBuilder var picture: Picture
  @ViewBuilder var content: Content
  @Environment(\.palette) private var p
  @Environment(\.colorScheme) private var scheme
  @Environment(\.accessibilityReduceMotion) private var still
  private static var melt: CGFloat { 190 }
  private static func dawn(_ paper: Color) -> [Gradient.Stop] {
    [(ForgeTone.ground, 0), (Color(hex: 0x2A120A), 0.2), (Color(hex: 0x7A3516), 0.42), (Color(hex: 0xD08A58), 0.62), (Color(hex: 0xF0D3BE), 0.8), (paper, 1)].map { .init(color: $0.0, location: $0.1) }
  }

  var body: some View {
    content
      .frame(maxWidth: .infinity, minHeight: height, alignment: .top)
      .background(alignment: .top) {
        ZStack(alignment: .top) {
          // In light mode dark becomes paper the way a sunrise does, through the forge's own colours; in dark
          // mode the page is already this dark, so there's nothing to see.
          VStack(spacing: 0) {
            ForgeTone.ground
            LinearGradient(stops: scheme == .dark ? [.init(color: ForgeTone.ground, location: 0), .init(color: ForgeTone.ground, location: 1)] : Self.dawn(p.bg), startPoint: .top, endPoint: .bottom).frame(height: Self.melt)
          }
          if embers > 0 { Embers(count: embers).padding(.top, 420) }
          picture.offset(y: still ? 0 : max(0, film.y) * 0.42).padding(.top, 420)
        }
        .padding(.top, -420).padding(.bottom, scheme == .dark ? 0 : -60)
      }
      .statusInk(film: film, until: height - 70)
      .environment(\.colorScheme, .dark)
  }
}

/// Sparks drifting up through the dark.
struct Embers: View {
  var count = 16
  @Environment(\.accessibilityReduceMotion) private var still
  var body: some View {
    if !still {
      TimelineView(.animation(minimumInterval: 1 / 30)) { tl in
        let t = tl.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 6000)
        Canvas { ctx, size in
          ctx.blendMode = .plusLighter
          for i in 0..<count {
            let a = Double(i), period = 6 + (a * 1.7).truncatingRemainder(dividingBy: 5), k = ((t + a * 2.3) / period).truncatingRemainder(dividingBy: 1)
            let x = size.width * (0.06 + (a * 0.618).truncatingRemainder(dividingBy: 1) * 0.88) + sin(k * 5 + a) * 14, y = size.height * (0.97 - k * 0.5)
            let on = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85, r = 1 + (a * 0.37).truncatingRemainder(dividingBy: 1.2)
            ctx.fill(Path(ellipseIn: CGRect(x: x - r * 3, y: y - r * 3, width: r * 6, height: r * 6)), with: .color(Color(hex: 0xFF8A3D).opacity(0.16 * on)))
            ctx.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)), with: .color(Color(hex: 0xFFD9A6).opacity(0.8 * on)))
          }
        }
      }
      .allowsHitTesting(false).accessibilityHidden(true)
    }
  }
}
