import SwiftUI
import UIKit

// The clock and battery are dark on paper and light on the forge. SwiftUI only offers the whole screen's
// colour scheme, so a clear window above the app carries the choice; it lets every touch through.
@MainActor final class StatusInk {
  static let shared = StatusInk()
  private final class Top: UIViewController {
    var light = false { didSet { if light != oldValue { setNeedsStatusBarAppearanceUpdate() } } }
    override var preferredStatusBarStyle: UIStatusBarStyle { light ? .lightContent : .default }
  }
  private final class Glass: UIWindow { override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? { nil } }
  private var window: Glass?
  private let top = Top()

  func set(light: Bool) {
    if window == nil, let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first {
      let w = Glass(windowScene: scene)
      top.view.backgroundColor = .clear; w.rootViewController = top; w.windowLevel = .statusBar + 1; w.isHidden = false
      window = w
    }
    // Follows the app's own light or dark, not only the phone's.
    window?.overrideUserInterfaceStyle = window?.windowScene?.windows.first { !($0 is Glass) }?.overrideUserInterfaceStyle ?? .unspecified
    top.light = light
  }
}

private struct StatusInkFor: ViewModifier {
  let film: ScrollFilm, until: CGFloat
  @State private var here = false
  func body(content: Content) -> some View {
    content
      .onAppear { here = true; StatusInk.shared.set(light: film.y < until) }
      .onDisappear { here = false; StatusInk.shared.set(light: false) }
      .onChange(of: film.y < until) { _, on in if here { StatusInk.shared.set(light: on) } }
  }
}

extension View {
  func statusInk(film: ScrollFilm, until: CGFloat) -> some View { modifier(StatusInkFor(film: film, until: until)) }
}
