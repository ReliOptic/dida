import SwiftUI

// Dida's own materials: sage felt behind the squirrel, paper for content and
// the pine of its cape for the one action. Glass is only for floating controls.
extension Color {
    static func adaptive(_ light: UInt32, _ dark: UInt32) -> Color {
        func color(_ hex: UInt32) -> UIColor {
            UIColor(red: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255,
                    blue: CGFloat(hex & 255) / 255, alpha: 1)
        }
        return Color(uiColor: UIColor { $0.userInterfaceStyle == .dark ? color(dark) : color(light) })
    }
    static let sage = adaptive(0xB9C8B4, 0x3A4D42)
    static let moss = adaptive(0x17332B, 0xF1EDE2)
    static let paper = adaptive(0xFAF6EE, 0x151614)
    static let tile = adaptive(0xECE8DC, 0x242723)
    static let pine = adaptive(0x1C4A3E, 0xA9D6C2)
    static let action = adaptive(0x1C4A3E, 0x2F6F5E)
}

extension View {
    @ViewBuilder func glass(in shape: some Shape) -> some View {
        if #available(iOS 26, *) {
            glassEffect(.regular.interactive(), in: shape)
        } else {
            background(.regularMaterial, in: shape)
        }
    }

    @ViewBuilder func actionStyle() -> some View {
        if #available(iOS 26, *) {
            buttonStyle(.glassProminent).buttonBorderShape(.capsule).controlSize(.large).tint(.action)
        } else {
            buttonStyle(.borderedProminent).buttonBorderShape(.capsule).controlSize(.large).tint(.action)
        }
    }

    @ViewBuilder func quietTabBar() -> some View {
        if #available(iOS 26, *) {
            tabBarMinimizeBehavior(.onScrollDown)
        } else {
            self
        }
    }
}
