import SwiftUI

// Home's one next step: this week's goal, the same rule and words as the web's Home
// (web/src/app/(app)/feed/next-step.tsx, ForgeKit/WeekGoal.swift). Others waiting on you first,
// then what makes your work verifiable, then keeping your streak. Done for the week: one quiet line
// instead of a card. Each button goes to the iPhone's own place for it when there is one (the
// composer, Clubs), and to the same page as the web's button otherwise (verifying and starting a
// project or a signature request happen on the web for now).
struct NextStepView: View {
  let goal: WeekGoal?
  var log: () -> Void
  var newProject: () -> Void = {}
  var ask: () -> Void = {}
  @Environment(AppNav.self) private var nav
  @Environment(\.palette) private var p
  @Environment(\.openURL) private var openURL

  var body: some View {
    if let goal {
      if goal.done {
        Label { Text("\(goal.text). Next week starts Monday.") } icon: { Icon("checkmark.seal.fill").foregroundStyle(p.ok) }
          .font(.subheadline).foregroundStyle(p.text2)
          .frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 4).padding(.vertical, 2)
          .accessibilityElement(children: .combine).accessibilityLabel("Next step: \(goal.text). Next week starts Monday.")
      } else {
        card(goal)
      }
    } else {
      // Holds the slot while the goal loads (nothing to show until it's real).
      Color.clear.frame(height: 1)
    }
  }

  private func go(_ goal: WeekGoal) {
    switch goal.id {
    case "update", "share": log()
    case "join": nav.tab = .clubs
    // Starting a project and asking a club to sign are native now (BRA-86).
    case "project": newProject()
    case "ask": ask()
    default: if let url = URL(string: goal.href, relativeTo: Env.webURL)?.absoluteURL { openURL(url) }
    }
  }

  // The mark, what to do, and one round ink button that does it (the design plan's next step).
  private func card(_ goal: WeekGoal) -> some View {
    Button { go(goal) } label: {
      HStack(spacing: 12) {
        Icon(Self.icon(goal.id)).font(.system(size: 17, weight: .medium)).foregroundStyle(p.brand)
          .frame(width: 40, height: 40).background(p.brandSoft, in: Circle())
        VStack(alignment: .leading, spacing: 2) {
          Text("Your next step".uppercased()).font(.caption2.weight(.semibold)).kerning(0.6).foregroundStyle(p.faint)
          Text(goal.text).font(.subheadline.weight(.medium)).foregroundStyle(p.text).multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
        }
        Spacer(minLength: 0)
        Icon("arrow.right").font(.system(size: 16, weight: .semibold)).foregroundStyle(p.onAccent)
          .frame(width: 44, height: 44).background(p.accent, in: Circle())
      }
      .padding(.leading, 16).padding(.trailing, 12).padding(.vertical, 12)
      .background(p.surface, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(p.border, lineWidth: 0.5))
      .contentShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
    }
    .buttonStyle(.plain)
    .sensoryFeedback(.impact(weight: .light), trigger: goal.id)
    .accessibilityLabel("Next step: \(goal.text)")
    .accessibilityHint(goal.action.isEmpty ? "" : goal.action)
  }

  private static func icon(_ id: String) -> String {
    switch id {
    case "verify": "checkmark.seal"
    case "join": "person.2"
    case "project": "folder"
    case "ask": "signature"
    default: "square.and.pencil"
    }
  }
}
