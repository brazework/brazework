import XCTest
@testable import ForgeKit

// Home's record line reads the same weeks as the web's (web/src/lib/school-analytics.ts weekly(),
// signedStreak()): signed in the week it was signed, waiting in the week it was asked.
final class RecordWeeksTests: XCTestCase {
  private let day: TimeInterval = 86_400
  // Thursday 4 December 2026, 18:00 UTC; its week starts Monday 1 December.
  private let now = Date(timeIntervalSince1970: 1_796_407_200)

  private func signed(_ daysAgo: Double, asked: Double? = nil) -> RecordMark {
    RecordMark(status: "verified", createdAt: now.addingTimeInterval(-(asked ?? daysAgo + 1) * day), reviewedAt: now.addingTimeInterval(-daysAgo * day))
  }

  func testWeeksEndThisWeekAndStartOnMondayUTC() {
    let w = RecordWeeks.weekly([], now: now)
    XCTAssertEqual(w.count, 12)
    XCTAssertEqual(w.last?.start, WeekLogic.weekStart(now))
    XCTAssertEqual(w[10].start, WeekLogic.weekStart(now).addingTimeInterval(-7 * day))
  }

  func testSignedCountsInTheWeekItWasSignedAndWaitingInTheWeekItWasAsked() {
    let marks = [signed(1), signed(1), signed(8, asked: 30),
                 RecordMark(status: "pending", createdAt: now.addingTimeInterval(-2 * day)),
                 RecordMark(status: "disputed", createdAt: now.addingTimeInterval(-9 * day)),
                 RecordMark(status: "refused", createdAt: now.addingTimeInterval(-2 * day))]
    let w = RecordWeeks.weekly(marks, now: now)
    XCTAssertEqual(w[11].signed, 2)
    XCTAssertEqual(w[11].waiting, 1)
    XCTAssertEqual(w[10].signed, 1)
    XCTAssertEqual(w[10].waiting, 1)
    XCTAssertEqual(w.reduce(0) { $0 + $1.signed }, 3)
  }

  func testOlderThanTheWindowCountsInTheTotalNotTheWeeks() {
    let b = RecordWeeks.balance([signed(200), signed(1)], now: now)
    XCTAssertEqual(b.total, 2)
    XCTAssertEqual(b.gained, 1)
    XCTAssertEqual(b.points.first, 1)
    XCTAssertEqual(b.points.last, 2)
  }

  // web/tests: "a streak through last week still counts; this week isn't over"
  func testStreakRunsThroughLastWeekWhenThisWeekIsEmpty() {
    XCTAssertEqual(RecordWeeks.signedStreak(RecordWeeks.weekly([signed(8), signed(15), signed(29)], now: now)), 2)
    XCTAssertEqual(RecordWeeks.signedStreak(RecordWeeks.weekly([signed(1), signed(8), signed(15)], now: now)), 3)
    XCTAssertEqual(RecordWeeks.signedStreak(RecordWeeks.weekly([signed(22)], now: now)), 0)
  }
}
