import Foundation
import Supabase

// Opportunities on iPhone (web/src/lib/role-match.ts, opportunities.ts and supabase/opportunities.sql):
// what companies need, next to what you've had signed. Torch's reading is made on the server
// (/api/opportunities/match) and kept in role_matches, which only you can read; the phone shows it, and
// sends your proof when you say so. A company never gets a score or an order. Tested in OpportunityTests.swift.

struct OpenRole: Decodable, Identifiable, Hashable, Sendable {
  let id: String, orgId: String, orgName: String, title: String, skills: [String], about: String, place: String, kind: String
  var myState: String?
  var mySentAt: Date?

  /// "Acme Aerospace, internship in Austin".
  var line: String { "\(orgName), \(kind)" + (place.isEmpty ? "" : place.lowercased() == "remote" ? ", remote" : " in \(place)") }
}

struct RoleMatch: Codable, Hashable, Sendable {
  struct Need: Codable, Hashable, Sendable { let need: String, results: [String], why: String }
  let role: String, needs: [Need], note: String, next: String
}

struct Opening: Identifiable, Hashable, Sendable {
  var role: OpenRole
  /// Torch's reading, when it has one that still fits this opening.
  let match: RoleMatch?
  var id: String { role.id }
  var needs: [RoleMatch.Need] { match?.needs ?? role.skills.map { .init(need: $0, results: [], why: "") } }
  var shown: Int { needs.filter { !$0.results.isEmpty }.count }
  /// The results that go with it: the best one for each need, up to the database's 8.
  var proof: [String] { var seen: [String] = []; for id in needs.flatMap({ $0.results.prefix(1) }) where !seen.contains(id) { seen.append(id) }; return Array(seen.prefix(8)) }
}

enum Opportunities {
  static let maxNote = 600

  static func state(_ s: String) -> String {
    switch s { case "seen": "They've read your proof"; case "talking": "They want to talk"; case "closed": "They went another way"; default: "Your proof is with them" }
  }

  /// Openings with your match for each. A saved reading is used only while it fits the opening, word for word,
  /// and every result it names is still signed and public.
  static func openings(_ roles: [OpenRole], _ matches: [RoleMatch], have: Set<String>) -> [Opening] {
    let by = Dictionary(matches.map { ($0.role, $0) }, uniquingKeysWith: { a, _ in a })
    let list = roles.map { r -> Opening in
      let m = by[r.id].flatMap { m in m.needs.map(\.need) == r.skills && m.needs.allSatisfy { $0.results.allSatisfy(have.contains) } ? m : nil }
      return Opening(role: r, match: m)
    }
    func order(_ o: Opening) -> Int { o.role.myState == "talking" ? 0 : o.role.myState == nil ? 1 : o.role.myState == "closed" ? 3 : 2 }
    return list.enumerated().sorted { a, b in
      let x = order(a.element), y = order(b.element)
      return x != y ? x < y : a.element.shown != b.element.shown ? a.element.shown > b.element.shown : a.offset < b.offset
    }.map(\.element)
  }

  /// What to ask Torch when a need has nothing signed behind it.
  static func getSigned(_ need: String, _ o: Opening) -> String {
    "\(o.role.orgName) needs \(need) for \(o.role.title), and nothing signed on my record shows it yet.\(o.match.map { $0.next.isEmpty ? "" : " You suggested: \($0.next)" } ?? "") Help me get that signed."
  }
}

extension API {
  static func openings(me: UUID, have: Set<String>) async throws -> [Opening] {
    struct Row: Decodable { let matches: [RoleMatch] }
    async let roles: [OpenRole] = supabase.rpc("open_roles").execute().value
    async let saved: [Row]? = try? await supabase.from("role_matches").select("matches").eq("uid", value: me).limit(1).execute().value
    return Opportunities.openings(try await roles, await saved?.first?.matches ?? [], have: have)
  }

  /// Has Torch read the openings against your record, if either changed since it last did. True when there's something new.
  static func matchOpenings() async -> Bool {
    struct Reply: Decodable { let changed: Bool }
    return (try? await webPost("api/opportunities/match", as: Reply.self))?.changed ?? false
  }

  static func sendProof(role: String, note: String, results: [String]) async throws {
    struct P: Encodable { let p_role: String, p_note: String, p_milestones: [String] }
    try await supabase.rpc("send_role_proof", params: P(p_role: role, p_note: String(note.prefix(Opportunities.maxNote)), p_milestones: Array(results.prefix(8)))).execute()
  }
  static func takeBackProof(role: String) async throws { try await supabase.rpc("take_back_role_proof", params: ["p_role": role]).execute() }
}
