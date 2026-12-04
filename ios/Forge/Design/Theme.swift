import SwiftUI

// The web app's skins (globals.css), light and dark, so Forge looks like Forge on both.
// One look, the web's (BRA-91): paper, ink and the forge's copper, in light and dark. The other skins
// (Blueprint, Fire, Aurora, Emerald) are gone so the app and brazework.com read as one product.
enum Skin: String, CaseIterable, Identifiable, Sendable {
  case forge
  var id: String { rawValue }
}

struct Palette: Sendable {
  var bg, surface, surface2, raised, border, text, text2, muted, faint, accent, onAccent: Color
  var grad: [Color]
  var danger = Color(hex: 0xDC2626)
  // The web's three kinds of proof, one colour each, everywhere (globals.css, the same in every skin):
  // green signed, blue backed by GitHub, amber waiting for a signature. Tag and pro as the web's.
  var ember = EmberColors.of(.forge)
  var ok = Color(hex: 0x15703A), info = Color(hex: 0x1D5FD6), wait = Color(hex: 0x8A5208), tag = Color(hex: 0x6D3FD0), pro = Color(hex: 0xB86E06)
  // The forge's copper (globals.css --brand, --brand-soft): streaks, the next step's mark, under the seam.
  var brand = Color(hex: 0xA8491F), brandSoft = Color(hex: 0xF6E7DE)

  var gradient: LinearGradient { LinearGradient(colors: grad, startPoint: .topLeading, endPoint: .bottomTrailing) }

  static func of(_ skin: Skin, dark: Bool) -> Palette {
    var p = base(skin, dark: dark)
    p.ember = .of(skin)
    if dark { p.brand = .init(hex: 0xE8946A); p.brandSoft = .init(hex: 0x2A1A12); p.ok = .init(hex: 0x4ADE80); p.info = .init(hex: 0x6EA8FF); p.wait = .init(hex: 0xFBBF24); p.tag = .init(hex: 0xA78BFA); p.pro = .init(hex: 0xFBBF24) }
    return p
  }

  private static func base(_ skin: Skin, dark: Bool) -> Palette {
    switch dark {
    // Graphite is the web's default (globals.css :root, the December 2026 redesign, BRA-86): paper,
    // white surfaces with hairline borders, ink text; the forge's warmth lives only in the band.
    case false: .init(bg: .init(hex: 0xF7F7F5), surface: .white, surface2: .init(hex: 0xF1F1EE), raised: .init(hex: 0xEAEAE6), border: .init(hex: 0xE4E4DF), text: .init(hex: 0x0F1012), text2: .init(hex: 0x2A2B2F), muted: .init(hex: 0x55565C), faint: .init(hex: 0x66676D), accent: .init(hex: 0x0F1012), onAccent: .white, grad: [.init(hex: 0x2A2B2F), .init(hex: 0x0F1012)])
    case true: .init(bg: .init(hex: 0x0B0C0E), surface: .init(hex: 0x131418), surface2: .init(hex: 0x16171B), raised: .init(hex: 0x1E1F24), border: .init(hex: 0x25262C), text: .init(hex: 0xEDEDEF), text2: .init(hex: 0xCBCCD1), muted: .init(hex: 0xA2A3AA), faint: .init(hex: 0x8F9098), accent: .init(hex: 0xF4F4F5), onAccent: .init(hex: 0x0B0C0E), grad: [.init(hex: 0xFFFFFF), .init(hex: 0xCBCCD1)], danger: .init(hex: 0xF87171))
    }
  }

  // The ember's copper (globals.css .island-ember): Ember's mark and the sign-in glow.
  static let brand = LinearGradient(colors: [Color(hex: 0xFFB35C), Color(hex: 0xE0612A), Color(hex: 0x8A2E10)], startPoint: .topLeading, endPoint: .bottomTrailing)
}

extension Color {
  init(hex: UInt32) {
    self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
  }
}

private struct PaletteKey: EnvironmentKey { static let defaultValue = Palette.of(.forge, dark: false) }
extension EnvironmentValues {
  var palette: Palette {
    get { self[PaletteKey.self] }
    set { self[PaletteKey.self] = newValue }
  }
}

// Picks the palette for the current light/dark mode.
struct Themed: ViewModifier {
  @AppStorage("forge-appearance") private var appearance = "system"
  @Environment(\.colorScheme) private var scheme

  func body(content: Content) -> some View {
    let p = Palette.of(.forge, dark: scheme == .dark)
    content
      .environment(\.palette, p)
      .tint(p.accent)
      .preferredColorScheme(appearance == "light" ? .light : appearance == "dark" ? .dark : nil)
  }
}
