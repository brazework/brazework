import XCTest
@testable import ForgeKit

// Ember on iPhone reads the same stream and offers the same one-tap actions as the web
// (web/src/lib/copilot-agent.ts parseStream, web/tests/ember-actions.test.ts).
final class EmberTests: XCTestCase {
  private let rs = "\u{1E}"
  private func frame(_ json: String) -> String { rs + json + rs }

  func testTextOutsideFramesToolsAndCardsInside() {
    let raw = "Let me look." + frame(#"{"tool":"search_clubs"}"#) + " Rocketry Club fits." + frame(#"{"proposal":{"id":"p1","kind":"join","club_id":"rkt","club_name":"Rocketry Club","privacy":"public"}}"#)
    let r = EmberLogic.parse(raw)
    XCTAssertEqual(r.text, "Let me look. Rocketry Club fits.")
    XCTAssertEqual(r.tools, ["search_clubs"])
    XCTAssertEqual(r.cards.map(\.kind), ["join"])
    XCTAssertEqual(r.cards.first?.title, "Join Rocketry Club")
    XCTAssertEqual(r.cards.first?.native, true)
  }

  func testAFrameStillArrivingIsSkippedUntilItsDone() {
    let half = "Checking." + rs + #"{"proposal":{"id":"p1","ki"#
    XCTAssertEqual(EmberLogic.parse(half).text, "Checking.")
    XCTAssertTrue(EmberLogic.parse(half).cards.isEmpty)
  }

  func testCardsKeepTheirFieldsAsWords() {
    let p = EmberLogic.parse(frame(#"{"proposal":{"id":"r1","kind":"rsvp","event_id":"e1","title":"Static fire","starts_at":"2026-11-22T15:00:00Z","where":"Field B","going":12,"cancel":false}}"#)).cards[0]
    XCTAssertEqual(p["going"], "12")
    XCTAssertEqual(p.confirmLabel, "Save my spot")
    XCTAssertEqual(p.title, "RSVP: Static fire")
    let post = EmberLogic.parse(frame(#"{"proposal":{"id":"x","kind":"post","body":"Hit 2 kN","postKind":"result","tags":["rocketry","test"]}}"#)).cards[0]
    XCTAssertEqual(post["tags"], "rocketry, test")
    XCTAssertEqual(post.detail, "Hit 2 kN")
  }

  func testTorchOpensNativeReviewWithDraftFields() {
    let m = EmberLogic.card(["id": "m", "kind": "milestone", "club_id": "rkt", "club_name": "Rocketry Club", "title": "Measured lift"])!
    XCTAssertTrue(m.native)
    XCTAssertEqual(m.confirmLabel, "Review result")
    XCTAssertEqual(m.milestoneDraft.clubId, "rkt")
    XCTAssertFalse(m.milestoneDraft.showOnProfile)
    let signature = EmberLogic.card(["id": "s", "kind": "signature", "milestone_id": "existing", "email": "mentor@example.com", "relationship": "mentor"])!
    XCTAssertTrue(signature.native)
    XCTAssertTrue(signature.milestoneDraft.byPerson)
    XCTAssertEqual(signature.milestoneDraft.milestoneId, "existing")
    XCTAssertEqual(signature.milestoneDraft.signerEmail, "mentor@example.com")
    let project = EmberLogic.card(["id": "p", "kind": "project", "title": "Static fire stand", "summary": "Build and test it", "status": "completed", "year": "2026"])!
    XCTAssertTrue(project.native)
    XCTAssertEqual(project.projectDraft.title, "Static fire stand")
    XCTAssertTrue(project.projectDraft.completed)
    XCTAssertTrue(project.projectDraft.isPrivate)
    XCTAssertEqual(m.title, "Ask Rocketry Club to verify")
    XCTAssertEqual(m.webPath, "/projects")
    let review = EmberLogic.card(["id": "r", "kind": "review", "club_id": "rkt", "member": "Josh", "verify": false])!
    XCTAssertFalse(review.native)
    XCTAssertEqual(review.title, "Decline Josh's milestone")
    XCTAssertEqual(review.webPath, "/c/rkt/manage?tab=verify")
  }

  // The four ways to start: none sends anyone to a club, and an opening to answer takes the second one's place.
  func testTheStartsNeverSendAnyoneToAClub() {
    let plain = EmberLogic.starts(opening: nil)
    XCTAssertEqual(plain.map(\.id), ["result", "opening", "sign", "resume"])
    XCTAssertFalse(plain.contains { $0.text.lowercased().contains("club") || $0.label.lowercased().contains("club") })
    XCTAssertEqual(plain.first { $0.id == "sign" }?.label, "Get something signed")
    let named = EmberLogic.starts(opening: "Acme's propulsion internship")
    XCTAssertEqual(named[1].label, "Answer Acme's propulsion internship")
    XCTAssertEqual(named[1].text, "Send my proof to Acme's propulsion internship.")
    XCTAssertEqual(named.count, 4)
  }

  func testGreetingAndHistoryAsTheRouteAcceptsIt() {
    XCTAssertEqual(EmberLogic.greeting("Josh"), "What did you make, Josh?")
    XCTAssertEqual(EmberLogic.greeting(""), "What did you make?")
    // The chat so far (TorchThread.history): at most 20 turns, each capped, failed turns and empty replies left out.
    var turns = (0..<24).map { TorchTurn(user: $0 % 2 == 0, raw: "turn \($0)") }
    turns.append(TorchTurn(user: false, raw: "", failed: true))
    let h = TorchThread.history(turns, [:])
    XCTAssertEqual(h.count, 20, "the route takes at most 20")
    XCTAssertEqual(h.last?["content"] as? String, "turn 23")
    XCTAssertEqual(h.first?["role"] as? String, "user")
    let long = TorchThread.history([TorchTurn(user: true, raw: String(repeating: "a", count: 7000))], [:])
    XCTAssertEqual((long[0]["content"] as? String)?.count, 6000)
  }
}
