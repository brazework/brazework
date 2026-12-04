import Foundation
import Supabase

// The record as a balance on iPhone Home (BRA-86): the same twelve weeks as the web's record line
// (web/src/lib/school-analytics.ts weekly() and signedStreak(), drawn by
// web/src/components/app/record-curve.tsx). A result counts in the week it was signed; a request
// counts in the week it was asked. Pure, so it's tested (RecordWeeksTests.swift mirrors the web's).

/// One of your milestones, as the line reads it.
struct RecordMark: Hashable, Sendable, Decodable {
  var status: String
  var createdAt: Date
  var reviewedAt: Date?
}

struct RecordWeek: Hashable, Sendable {
  /// Monday 00:00 UTC.
  var start: Date
  var signed: Int
  var waiting: Int
}

/// What Home's hero shows: the total, the weeks, and what's waiting.
struct RecordBalance: Hashable, Sendable {
  var total: Int
  var waiting: Int
  var weeks: [RecordWeek]
  /// The running total at the end of each week (what was signed before the window, then each week's).
  var points: [Int] { RecordWeeks.points(weeks, total: total) }
  /// Signed in the window.
  var gained: Int { weeks.reduce(0) { $0 + $1.signed } }
  var streak: Int { RecordWeeks.signedStreak(weeks) }
  var isEmpty: Bool { total == 0 }

  static let empty = RecordBalance(total: 0, waiting: 0, weeks: [])
}

enum RecordWeeks {
  private static let week: TimeInterval = 7 * 86_400

  /// The last `n` weeks, oldest first, ending with this one.
  static func weekly(_ marks: [RecordMark], now: Date = .now, n: Int = 12) -> [RecordWeek] {
    let last = WeekLogic.weekStart(now)
    var weeks = (0..<n).map { i in RecordWeek(start: last.addingTimeInterval(-Double(n - 1 - i) * week), signed: 0, waiting: 0) }
    func index(_ t: Date) -> Int? {
      let i = n - 1 - Int(((last.timeIntervalSince1970 - WeekLogic.weekStart(t).timeIntervalSince1970) / week).rounded())
      return i >= 0 && i < n ? i : nil
    }
    for m in marks {
      if m.status == "verified", let r = m.reviewedAt { if let i = index(r) { weeks[i].signed += 1 } }
      else if m.status == "pending" || m.status == "disputed" { if let i = index(m.createdAt) { weeks[i].waiting += 1 } }
    }
    return weeks
  }

  /// Weeks in a row, ending this week or last, with something signed (this week isn't over yet).
  static func signedStreak(_ weeks: [RecordWeek]) -> Int {
    var i = weeks.count - 1
    if i >= 0 && weeks[i].signed == 0 { i -= 1 }
    var n = 0
    while i >= 0 && weeks[i].signed > 0 { n += 1; i -= 1 }
    return n
  }

  static func points(_ weeks: [RecordWeek], total: Int) -> [Int] {
    let before = max(0, total - weeks.reduce(0) { $0 + $1.signed })
    var run = before
    return weeks.map { run += $0.signed; return run }
  }

  static func balance(_ marks: [RecordMark], now: Date = .now, n: Int = 12) -> RecordBalance {
    RecordBalance(total: marks.filter { $0.status == "verified" }.count,
                  waiting: marks.filter { $0.status == "pending" || $0.status == "disputed" }.count,
                  weeks: weekly(marks, now: now, n: n))
  }
}

extension API {
  /// Your milestones' status and times, for the record line.
  static func recordBalance(of owner: UUID) async throws -> RecordBalance {
    try await RecordWeeks.balance(marks { $0.eq("owner_id", value: owner) })
  }

  /// The same, for the milestones on these projects (Projects' balance and its weeks).
  static func recordBalance(projects ids: [String]) async throws -> RecordBalance {
    guard !ids.isEmpty else { return .empty }
    return try await RecordWeeks.balance(marks { $0.in("project_id", values: ids) })
  }

  // A page at a time (the API returns at most 1,000 rows), so a long record still counts in full.
  private static func marks(_ only: (PostgrestFilterBuilder) -> PostgrestFilterBuilder) async throws -> [RecordMark] {
    var marks: [RecordMark] = [], from = 0
    while true {
      let page: [RecordMark] = try await only(supabase.from("milestones").select("status, created_at, reviewed_at"))
        .order("created_at").range(from: from, to: from + 999).execute().value
      marks += page
      if page.count < 1000 { return marks }
      from += 1000
    }
  }
}
