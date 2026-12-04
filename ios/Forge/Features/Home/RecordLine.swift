import SwiftUI

// The record as a balance (BRA-86), the iPhone's version of the web's record line
// (web/src/components/app/record-curve.tsx): the signed total in large light type, and under it the
// record growing week by week as one smooth line. Put a finger on the line and drag: a hairline and a
// dot follow it, the number reads that week, and each week you cross ticks. Nothing around it moves
// while you scrub (the reading has its own fixed line). Draws itself in once; still with Reduce Motion.
struct RecordLine: View {
  var balance: RecordBalance
  var label = "Signed results on your record"
  @State private var at: Int?
  @State private var drawn: CGFloat = 0
  @Environment(\.palette) private var p
  @Environment(\.accessibilityReduceMotion) private var still

  private var points: [Int] { balance.points }
  private var n: Int { points.count }
  private var shown: Int { at ?? max(0, n - 1) }
  private var empty: Bool { balance.isEmpty || n == 0 }

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      header.padding(.horizontal, 20).padding(.top, 18)
      if empty {
        Color.clear.frame(height: 18)
      } else {
        chart.frame(height: 104).padding(.top, 10)
        axis.padding(.horizontal, 20).padding(.top, 4)
      }
    }
    .onAppear {
      guard drawn == 0 else { return }
      if still { drawn = 1 } else { withAnimation(.easeOut(duration: 0.9).delay(0.15)) { drawn = 1 } }
    }
  }

  private var header: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(label).font(.footnote).foregroundStyle(p.muted)
      HStack(alignment: .firstTextBaseline, spacing: 10) {
        BalanceNumber(value: empty ? balance.total : points[shown])
          .animation(.snappy(duration: 0.18), value: shown)
        reading.font(.footnote).foregroundStyle(p.muted).lineLimit(1)
      }
      Text(balance.waiting > 0 ? "\(balance.waiting) waiting to be signed" : "Nothing waiting to be signed")
        .font(.footnote).foregroundStyle(p.faint)
    }
    .accessibilityElement(children: .combine)
  }

  @ViewBuilder private var reading: some View {
    if empty {
      Text("Your first signed result starts the line")
    } else if let at {
      let week = balance.weeks[at]
      Text("week of \(Self.day(week.start))") + (week.signed > 0 ? Text(", ") + Text("+\(week.signed)").foregroundStyle(p.ok).fontWeight(.medium) + Text(" that week") : Text(""))
    } else if balance.gained > 0 {
      Text("+\(balance.gained)").foregroundStyle(p.ok).fontWeight(.medium) + Text(" in \(n) weeks")
    } else {
      Text("Nothing new in \(n) weeks")
    }
  }

  private var chart: some View {
    GeometryReader { g in
      let w = g.size.width, h = g.size.height
      let lo = Double(points.min() ?? 0), hi = Double(points.max() ?? 0)
      let x = { (i: Int) -> CGFloat in n == 1 ? w / 2 : CGFloat(i) / CGFloat(n - 1) * (w - 22) }
      let y = { (v: Int) -> CGFloat in hi == lo ? h * 0.55 : 14 + (1 - CGFloat((Double(v) - lo) / (hi - lo))) * (h * 0.8 - 14) }
      let pts = points.indices.map { CGPoint(x: x($0), y: y(points[$0])) }
      let line = Self.smooth(pts, to: w)
      ZStack(alignment: .topLeading) {
        Self.area(line, w: w, h: h).fill(LinearGradient(colors: [p.ok.opacity(0.2), p.ok.opacity(0)], startPoint: .top, endPoint: .bottom))
          .opacity(Double(drawn))
        line.trim(from: 0, to: drawn).stroke(p.ok, style: StrokeStyle(lineWidth: 2.25, lineCap: .round, lineJoin: .round))
        // The reading: a hairline and a dot on the week.
        Rectangle().fill(p.border).frame(width: 1, height: h).offset(x: x(shown)).opacity(at == nil ? 0 : 1)
        Circle().fill(p.ok).frame(width: 12, height: 12)
          .overlay(Circle().strokeBorder(p.surface, lineWidth: 2))
          .background(Circle().fill(p.ok.opacity(0.16)).frame(width: 20, height: 20))
          .position(x: x(shown), y: y(points[shown]))
          .opacity(Double(drawn))
      }
      .animation(.snappy(duration: 0.15), value: shown)
      .contentShape(Rectangle())
      .gesture(
        DragGesture(minimumDistance: 0)
          .onChanged { v in
            let i = max(0, min(n - 1, Int((v.location.x / max(1, w - 22) * CGFloat(n - 1)).rounded())))
            if i != at { at = i }
          }
          .onEnded { _ in withAnimation(.snappy) { at = nil } }
      )
    }
    .sensoryFeedback(.selection, trigger: at) { old, new in new != nil && old != new }
    .accessibilityElement()
    .accessibilityLabel("Your record over the last \(n) weeks")
    .accessibilityValue(at.map { "\(points[$0]) by the week of \(Self.day(balance.weeks[$0].start))" } ?? "\(balance.total) signed")
    .accessibilityHint("Swipe up or down to read week by week.")
    .accessibilityAdjustableAction { dir in
      switch dir {
      case .increment: at = min(n - 1, (at ?? n - 1) + 1)
      case .decrement: at = max(0, (at ?? n - 1) - 1)
      @unknown default: break
      }
    }
  }

  private var axis: some View {
    HStack {
      Text(balance.weeks.first.map { Self.day($0.start) } ?? "")
      Spacer()
      Text(balance.weeks.indices.contains(n / 2) ? Self.day(balance.weeks[n / 2].start) : "")
      Spacer()
      Text("This week")
    }
    .font(.system(size: 11, design: .monospaced)).foregroundStyle(p.faint)
    .accessibilityHidden(true)
  }

  private static let fmt: DateFormatter = { let f = DateFormatter(); f.dateFormat = "MMM d"; f.timeZone = TimeZone(identifier: "UTC"); return f }()
  static func day(_ d: Date) -> String { fmt.string(from: d) }

  /// A smooth line through the points that never overshoots them (monotone cubic, as on the web), so a
  /// record that only grows is never drawn dipping; it runs on flat to the right edge.
  static func smooth(_ p: [CGPoint], to width: CGFloat) -> Path {
    var path = Path()
    guard let first = p.first else { return path }
    path.move(to: first)
    if p.count > 1 {
      let d = (1..<p.count).map { (p[$0].y - p[$0 - 1].y) / (p[$0].x - p[$0 - 1].x) }
      var m = p.indices.map { i -> CGFloat in i == 0 ? d[0] : i == p.count - 1 ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2 }
      for i in d.indices {
        if d[i] == 0 { m[i] = 0; m[i + 1] = 0; continue }
        let a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b
        if h > 9 { let t = 3 / h.squareRoot(); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i] }
      }
      for i in 0..<(p.count - 1) {
        let dx = (p[i + 1].x - p[i].x) / 3
        path.addCurve(to: p[i + 1], control1: CGPoint(x: p[i].x + dx, y: p[i].y + m[i] * dx), control2: CGPoint(x: p[i + 1].x - dx, y: p[i + 1].y - m[i + 1] * dx))
      }
    }
    path.addLine(to: CGPoint(x: width, y: p[p.count - 1].y))
    return path
  }

  static func area(_ line: Path, w: CGFloat, h: CGFloat) -> Path {
    var a = line
    a.addLine(to: CGPoint(x: w, y: h)); a.addLine(to: CGPoint(x: 0, y: h)); a.closeSubpath()
    return a
  }
}
