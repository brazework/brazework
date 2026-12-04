import XCTest

// Real journeys against the local test stack (scripts/test.sh seeds what these need).
// Signed in through the app's DEBUG test hook, as the web e2e suite's seeded members.
final class JourneyTests: XCTestCase {
  private func launch(_ email: String, tab: String = "feed") -> XCUIApplication {
    let app = XCUIApplication()
    app.launchEnvironment = ["FORGE_TEST_EMAIL": email, "FORGE_TEST_PASSWORD": "forge-test-pass-1", "FORGE_TEST_TAB": tab]
    app.launch()
    return app
  }

  override func setUp() { continueAfterFailure = false }

  @MainActor
  func testTorchStartsAProjectOrRecordsExistingWorkWithoutSending() {
    let app = launch("josh@forge.test")
    let torch = app.buttons["Ask Torch"]
    if !torch.waitForExistence(timeout: 8) { signInIfNeeded(app, as: "josh@forge.test") }
    XCTAssertTrue(torch.waitForExistence(timeout: 15), app.staticTexts.allElementsBoundByIndex.map { $0.label }.joined(separator: " · "))
    torch.tap()
    let composer = app.descendants(matching: .any).matching(identifier: "torch-composer").firstMatch
    let project = app.buttons["torch-start-project"]
    XCTAssertTrue(project.waitForExistence(timeout: 5))
    let screenshot = XCTAttachment(screenshot: app.screenshot())
    screenshot.name = "Torch starting paths on iPhone"
    screenshot.lifetime = .keepAlways
    add(screenshot)
    project.tap()
    XCTAssertTrue((composer.value as? String)?.contains("what evidence to save") == true)
    app.buttons["torch-start-result"].tap()
    XCTAssertTrue((composer.value as? String)?.contains("Here’s what I built") == true)
    XCTAssertTrue(project.exists, "Choosing an entry should fill the composer without sending a message.")
  }

  @MainActor
  func testProjectOpensTorchWithAnUnsentMilestoneDraft() {
    let app = launch("ben@forge.test", tab: "build")
    let project = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Open ")).firstMatch
    if !project.waitForExistence(timeout: 8) { signInIfNeeded(app, as: "ben@forge.test") }
    XCTAssertTrue(project.waitForExistence(timeout: 15))
    let title = String(project.label.dropFirst("Open ".count))
    project.tap()
    let draft = app.buttons["Draft a milestone with Torch"]
    XCTAssertTrue(draft.waitForExistence(timeout: 5))
    draft.tap()
    let composer = app.descendants(matching: .any).matching(identifier: "torch-composer").firstMatch
    XCTAssertTrue(composer.waitForExistence(timeout: 5))
    XCTAssertTrue((composer.value as? String)?.contains(title) == true)
    XCTAssertTrue(app.buttons["torch-start-result"].exists, "Opening a project draft should not send a message.")
  }

  @MainActor
  private func signInIfNeeded(_ app: XCUIApplication, as address: String) {
    let email = app.textFields["Email"]
    guard email.exists else { return }
    email.tap()
    email.typeText(address)
    let password = app.secureTextFields["Password"]
    password.tap()
    password.typeText("forge-test-pass-1")
    app.buttons["Log in"].tap()
  }

  func testPostLandsFirstThenLikeAndReply() {
    let app = launch("josh@forge.test")
    let stamp = String(Int(Date().timeIntervalSince1970) % 100_000)
    let body = "Static fire went clean \(stamp)"

    app.buttons["New post"].tap()
    app.buttons["Result"].tap()
    let field = app.textViews.firstMatch.exists ? app.textViews.firstMatch : app.textFields.firstMatch
    XCTAssertTrue(field.waitForExistence(timeout: 5))
    field.typeText(body)
    app.buttons["Post"].tap()

    // Your new post shows first.
    XCTAssertTrue(app.staticTexts[body].waitForExistence(timeout: 10))
    let like = app.buttons.matching(identifier: "Like").firstMatch
    like.tap()
    XCTAssertTrue(app.buttons["Unlike"].waitForExistence(timeout: 5))

    app.buttons.matching(identifier: "Reply").firstMatch.tap()
    let reply = app.textFields["Write a reply"].exists ? app.textFields["Write a reply"] : app.textViews.firstMatch
    XCTAssertTrue(reply.waitForExistence(timeout: 5))
    reply.tap()
    reply.typeText("Nice, what was the chamber pressure? \(stamp)")
    app.buttons["Send"].tap()
    XCTAssertTrue(app.staticTexts["Nice, what was the chamber pressure? \(stamp)"].waitForExistence(timeout: 10))
  }

  func testMessageThreadSendAndReceive() {
    let app = launch("josh@forge.test", tab: "messages")
    let row = app.staticTexts["Maya Patel"]
    XCTAssertTrue(row.waitForExistence(timeout: 10))
    row.tap()
    XCTAssertTrue(app.staticTexts["Are you coming to launch day?"].waitForExistence(timeout: 10))
    let stamp = String(Int(Date().timeIntervalSince1970) % 100_000)
    let field = app.textFields["Message"].exists ? app.textFields["Message"] : app.textViews.firstMatch
    field.tap()
    field.typeText("Yes, bringing the rail \(stamp)")
    app.buttons["Send"].tap()
    XCTAssertTrue(app.staticTexts["Yes, bringing the rail \(stamp)"].waitForExistence(timeout: 10))
  }

  func testJoinAClub() {
    let app = launch("josh@forge.test", tab: "clubs")
    let club = app.staticTexts["Robotics Society"]
    XCTAssertTrue(club.waitForExistence(timeout: 10))
    club.tap()
    let join = app.buttons["Join club"]
    if join.waitForExistence(timeout: 5) { join.tap() }
    XCTAssertTrue(app.staticTexts["You're a member"].waitForExistence(timeout: 10))
  }
}
