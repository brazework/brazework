import Foundation
import Supabase

// A record you can question, on iPhone: the web's brain (web/src/lib/record-brain.ts, brain-shape.ts and
// components/profile/record-brain.tsx). Every lit point is a signed result, the people around it are who
// signed, and an answer lights up the work it came from. The answering itself stays on the server
// (web/src/app/api/record/[id]/ask); here is what the picture needs. Pure parts tested in BrainTests.swift.

/// One public, signed result, as the brain draws it.
struct BrainFact: Identifiable, Hashable, Sendable {
  let id: String, title: String, project: String, projectId: String, on: String, signer: String, from: String
}

struct BrainAnswer: Decodable, Hashable, Sendable {
  /// yes, partly, no, or outside (a question no record can answer).
  let answer: String, found: String, uses: [String], missing: String, next: [String]
}

struct BrainTurn: Identifiable, Hashable, Sendable { let id = UUID(); let q: String; let a: BrainAnswer }

struct BrainPoint: Hashable, Sendable {
  var x: Double, y: Double
  func distance(_ o: BrainPoint) -> Double { ((x - o.x) * (x - o.x) + (y - o.y) * (y - o.y)).squareRoot() }
}

struct BrainPlace: Sendable {
  struct Result: Identifiable, Hashable, Sendable { let id: String, title: String, project: String; let at: BrainPoint }
  struct Signer: Identifiable, Hashable, Sendable { var id: String { name.lowercased() }; let name: String, from: String; let results: [String]; let at: BrainPoint }
  var results: [Result] = [], signers: [Signer] = [], chains: [[String]] = []
}

enum Brain {
  static let width = 460.0, height = 340.0
  static let maxLit = 24, maxSigners = 6

  /// Only what anyone may see: signed now, with the result and its project public (the web's showsInGraph).
  static func facts(_ items: [RecordItem]) -> [BrainFact] {
    items.filter { $0.canShareVerification }.map { m in
      let s = signer(m)
      return BrainFact(id: m.id, title: m.title, project: m.project?.title ?? "", projectId: m.projectId, on: m.achievedOn, signer: s.name, from: s.from)
    }
  }

  /// "Dr. Priya Lee, Assistant Professor · utexas.edu" is Dr. Priya Lee, from utexas.edu; a club's officer is from the club.
  static func signer(_ m: RecordItem) -> (name: String, from: String) {
    if let v = m.vouchedBy, !v.isEmpty {
      let parts = v.components(separatedBy: " · ")
      let name = parts[0].components(separatedBy: ",")[0].trimmingCharacters(in: .whitespaces)
      return (name.isEmpty ? parts[0] : name, parts.count > 1 ? parts.last! : "")
    }
    if let r = m.reviewerName, !r.isEmpty { return (r, m.communityName ?? "") }
    return (m.communityName ?? "Someone who saw it", "")
  }

  // MARK: The picture. The same shape as the web's, so a record looks like itself on both.

  static func inBrain(_ p: BrainPoint) -> Bool {
    func lobe(_ cx: Double, _ cy: Double, _ rx: Double, _ ry: Double) -> Bool { let a = (p.x - cx) / rx, b = (p.y - cy) / ry; return a * a + b * b <= 1 }
    return lobe(160, 146, 100, 82) || lobe(246, 128, 118, 90) || lobe(300, 160, 78, 72) || lobe(186, 196, 70, 42) || lobe(304, 232, 50, 30) || (p.x > 240 && p.x < 268 && p.y > 200 && p.y < 292)
  }

  static let mesh: (points: [BrainPoint], links: [(Int, Int)]) = {
    let gap = 21.0
    func wobble(_ i: Int, _ j: Int, _ k: Double) -> Double { let v = sin(Double(i) * 127.1 + Double(j) * 311.7 + k * 74.7) * 43758.5453; return v - v.rounded(.down) - 0.5 }
    var points: [BrainPoint] = [], links: [(Int, Int)] = []
    var j = 0
    while Double(j) * gap * 0.87 < height {
      var i = 0
      while Double(i) * gap < width {
        let p = BrainPoint(x: Double(i) * gap + Double(j % 2) * (gap / 2) + wobble(i, j, 1) * 11, y: Double(j) * gap * 0.87 + wobble(i, j, 2) * 11)
        if inBrain(p) { points.append(p) }
        i += 1
      }
      j += 1
    }
    for a in points.indices { for b in points.indices where b > a && points[a].distance(points[b]) < gap * 1.32 { links.append((a, b)) } }
    return (points, links)
  }()

  private static let lobes = [BrainPoint(x: 208, y: 112), .init(x: 306, y: 142), .init(x: 122, y: 138), .init(x: 232, y: 176), .init(x: 300, y: 226), .init(x: 164, y: 200)]

  static func place(_ facts: [BrainFact]) -> BrainPlace {
    // In pieces, so the compiler doesn't have to guess every type of the chain at once.
    let byProject: [String: [BrainFact]] = Dictionary(grouping: facts, by: { $0.projectId })
    let ordered: [[BrainFact]] = byProject.values.sorted { (a: [BrainFact], b: [BrainFact]) -> Bool in
      if a.count != b.count { return a.count > b.count }
      return a[0].project < b[0].project
    }
    let groups: [[BrainFact]] = Array(ordered.prefix(lobes.count))
    var picked = groups.map { _ in [BrainFact]() }, n = 0, k = 0
    while n < maxLit, groups.contains(where: { $0.count > k }) {
      for (i, g) in groups.enumerated() where g.count > k && n < maxLit { picked[i].append(g[k]); n += 1 }
      k += 1
    }
    var taken: [BrainPoint] = []
    // Two lit points never sit side by side: each needs room for a finger.
    func near(_ to: BrainPoint) -> BrainPoint {
      let best = mesh.points.filter { p in taken.allSatisfy { $0.distance(p) >= 27 } }.min { $0.distance(to) < $1.distance(to) } ?? to
      taken.append(best)
      return best
    }
    var out = BrainPlace()
    for (i, g) in picked.enumerated() {
      out.results += g.map { (f: BrainFact) -> BrainPlace.Result in BrainPlace.Result(id: f.id, title: f.title, project: f.project, at: near(lobes[i])) }
      if g.count > 1 { out.chains.append(g.map { $0.id }) }
    }
    // Signers sit outside, toward what they signed, apart from each other.
    let at = Dictionary(uniqueKeysWithValues: out.results.map { ($0.id, $0.at) })
    var people: [(name: String, from: String, results: [String])] = []
    for f in facts where at[f.id] != nil {
      if let x = people.firstIndex(where: { $0.name.lowercased() == f.signer.lowercased() }) { people[x].results.append(f.id) } else { people.append((f.signer, f.from, [f.id])) }
    }
    let shown = Array(people.sorted { $0.results.count != $1.results.count ? $0.results.count > $1.results.count : $0.name < $1.name }.prefix(maxSigners))
    let toward = shown.map { s -> Double in
      let m = s.results.compactMap { at[$0] }, c = Double(m.count)
      return atan2(m.reduce(0) { $0 + $1.x } / c - 226, -(m.reduce(0) { $0 + $1.y } / c - 158)) * 180 / .pi
    }
    for (s, a) in zip(shown, spread(toward, gap: 360 / Double(max(6, shown.count + 1)))) {
      out.signers.append(.init(name: s.name, from: s.from, results: s.results, at: .init(x: width / 2 + 190 * sin(a * .pi / 180), y: 160 - 132 * cos(a * .pi / 180))))
    }
    return out
  }

  /// Angles kept in order and at least `gap` apart (web/src/lib/proof-graph.ts spread).
  static func spread(_ angles: [Double], gap: Double) -> [Double] {
    let n = angles.count
    func wrap(_ a: Double) -> Double { let r = a.truncatingRemainder(dividingBy: 360); return r < 0 ? r + 360 : r }
    guard n > 1 else { return angles.map(wrap) }
    let g = min(gap, 360 / Double(n)), order = angles.enumerated().map { (a: wrap($0.element), i: $0.offset) }.sorted { $0.a != $1.a ? $0.a < $1.a : $0.i < $1.i }
    var a = order.map(\.a)
    for _ in 0..<200 {
      var moved = false
      for k in 0..<n {
        let j = (k + 1) % n, d = j == 0 ? a[0] + 360 - a[n - 1] : a[j] - a[k]
        if d < g - 1e-6 { let push = (g - d) / 2; a[k] -= push; a[j] += push; moved = true }
      }
      for k in 1..<n where a[k] < a[k - 1] { a[k] = a[k - 1] }
      if !moved { break }
    }
    var out = [Double](repeating: 0, count: n)
    for (k, o) in order.enumerated() { out[o.i] = wrap(a[k]) }
    return out
  }

  /// The first questions to offer: ones this record can answer (record-brain.ts starters).
  static func starters(_ facts: [BrainFact], first: String, own: Bool) -> [String] {
    guard let newest = facts.first else { return [] }
    var out = [own ? "What have I built?" : "What has \(first.isEmpty ? "they" : first) built?", "Who can confirm it?"]
    if facts.contains(where: { $0.title.contains(where: \.isNumber) }) { out.append("What was measured?") }
    if !newest.project.isEmpty, newest.project.count <= 40 { out.append("What happened on \(newest.project)?") }
    return out
  }
}

extension API {
  /// The website's routes with the app's sign-in: the reply, or the route's own sentence as the error.
  static func webPost<T: Decodable>(_ path: String, _ body: [String: Any] = [:], as: T.Type) async throws -> T {
    var req = URLRequest(url: Env.web(path))
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue("Bearer \(try await supabase.auth.session.accessToken)", forHTTPHeaderField: "Authorization")
    req.httpBody = try JSONSerialization.data(withJSONObject: body)
    req.timeoutInterval = 90
    let (data, response) = try await URLSession.shared.data(for: req)
    guard (response as? HTTPURLResponse)?.statusCode == 200 else {
      throw EmberError.server((try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["message"] as? String ?? "That didn't go through. Try again.")
    }
    return try JSONDecoder().decode(T.self, from: data)
  }

  static func askRecord(_ member: UUID, _ question: String, before: [BrainTurn]) async throws -> BrainAnswer {
    try await webPost("api/record/\(member.uuidString.lowercased())/ask",
                      ["question": String(question.prefix(300)), "before": before.suffix(3).map { ["q": $0.q, "a": String($0.a.answer.prefix(600))] }], as: BrainAnswer.self)
  }

  struct OpenQuestion: Decodable, Identifiable, Hashable, Sendable { let id: String, question: String, missing: String }
  /// What people asked your record that nothing signed answers yet, and never who asked.
  static func openQuestions() async -> [OpenQuestion] { (try? await supabase.rpc("my_open_questions").execute().value) ?? [] }
}
