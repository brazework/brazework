import Observation
import SwiftUI

// The app's places, as on the web (web/src/lib/places.ts): Home (what needs you), Record (what you've done and
// who signed it) and Opportunities (where it takes you). Torch works everywhere, so it isn't a place.
enum Place: String, CaseIterable {
  case home, record, opportunities
  var name: String { switch self { case .home: "Home"; case .record: "Record"; case .opportunities: "Opportunities" } }
  var icon: String { switch self { case .home: "house"; case .record: "checkmark.seal"; case .opportunities: "safari" } }
}
enum RecordPart: String, CaseIterable { case results = "Results", projects = "Projects" }
enum OpportunityPart: String, CaseIterable { case you = "For you", groups = "Groups", chats = "Chats" }
/// Opens Torch, asking `question` at once or leaving `draft` in the box to finish.
struct TorchStart: Identifiable { let id = UUID(); var question = ""; var draft = "" }

/// The old five tabs. Links and FORGE_TEST_TAB still use the names; each lands in the place that holds it now.
enum AppTab: String { case feed, build, clubs, me, messages, opportunities }

@MainActor @Observable
final class AppNav {
  var place = Place.home
  var record = RecordPart.results
  var opportunities = OpportunityPart.you
  var torch: TorchStart?

  init() {
    #if DEBUG
    if let t = ProcessInfo.processInfo.environment["FORGE_TEST_TAB"], let tab = AppTab(rawValue: t) { show(tab) }
    #endif
  }

  func go(_ to: Place) { place = to }

  func show(_ tab: AppTab) {
    switch tab {
    case .feed: place = .home
    case .build: place = .record; record = .projects
    case .me: place = .record; record = .results
    case .clubs: place = .opportunities; opportunities = .groups
    case .messages: place = .opportunities; opportunities = .chats
    case .opportunities: place = .opportunities; opportunities = .you
    }
  }
}
