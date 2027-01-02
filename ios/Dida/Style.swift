import SwiftUI

// Semantic colors. Each resolves for light, dark and increased contrast.
extension Color {
    static func adaptive(_ light: UInt32, _ dark: UInt32, contrast: (UInt32, UInt32)? = nil) -> Color {
        func color(_ hex: UInt32) -> UIColor {
            UIColor(red: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255,
                    blue: CGFloat(hex & 255) / 255, alpha: 1)
        }
        return Color(uiColor: UIColor { traits in
            let pair = traits.accessibilityContrast == .high ? contrast ?? (light, dark) : (light, dark)
            return traits.userInterfaceStyle == .dark ? color(pair.1) : color(pair.0)
        })
    }
    // Forest light, from the canopy behind Dida down to the ground.
    static let canopy = adaptive(0xA9C1AC, 0x24382F)
    static let clearing = adaptive(0xDCE7DD, 0x16211C)
    static let ground = adaptive(0xF1F5F1, 0x0C110F)
    static let sunlight = adaptive(0xF4F8E6, 0x4A6B58)

    static let ink = adaptive(0x12291F, 0xF0F4F0)
    static let surface = adaptive(0xFFFFFF, 0x1C2521)
    static let well = adaptive(0xE2EAE3, 0x27322D)
    static let edge = adaptive(0x12291F, 0xFFFFFF)
    static let pine = adaptive(0x17604A, 0x9ADDBF, contrast: (0x0B4332, 0xC4F2DE))
    static let action = adaptive(0x17604A, 0x24765C)
}

// Soft light behind everything. It never moves, so reading stays calm.
struct Ambient: View {
    var body: some View {
        ZStack {
            LinearGradient(stops: [.init(color: .canopy, location: 0), .init(color: .clearing, location: 0.42),
                                   .init(color: .ground, location: 0.8)], startPoint: .top, endPoint: .bottom)
            RadialGradient(colors: [Color.sunlight.opacity(0.72), Color.sunlight.opacity(0)],
                           center: UnitPoint(x: 0.76, y: 0.2), startRadius: 0, endRadius: 280)
        }
        .ignoresSafeArea()
    }
}

extension View {
    @ViewBuilder func glass(in shape: some Shape, interactive: Bool = true) -> some View {
        if #available(iOS 26, *) {
            glassEffect(interactive ? .regular.interactive() : .regular, in: shape)
        } else {
            background(.ultraThinMaterial, in: shape)
                .overlay { shape.stroke(Color.edge.opacity(0.08), lineWidth: 1) }
                .shadow(color: .black.opacity(0.08), radius: 12, y: 4)
        }
    }

    // Content sits on an opaque surface with a fine inner edge and a soft drop.
    func card(_ radius: CGFloat = 24) -> some View {
        let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
        return background(Color.surface, in: shape)
            .clipShape(shape)
            .overlay { shape.strokeBorder(Color.edge.opacity(0.08), lineWidth: 1) }
            .compositingGroup()
            .shadow(color: .black.opacity(0.08), radius: 16, y: 8)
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

struct Press: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var still

    func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed && !still ? 0.975 : 1)
            .opacity(configuration.isPressed && still ? 0.8 : 1)
            .animation(still ? nil : Feel.press, value: configuration.isPressed)
    }
}

// Dida hops when tapped or when something new arrives, and leans as you scroll.
struct Squirrel: View {
    let height: CGFloat
    var arrivals = 0
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var taps = 0

    private enum Hop: CaseIterable {
        case stand, crouch, leap, land
        var squash: CGSize {
            switch self {
            case .stand: CGSize(width: 1, height: 1)
            case .crouch: CGSize(width: 1.05, height: 0.92)
            case .leap: CGSize(width: 0.97, height: 1.05)
            case .land: CGSize(width: 1.03, height: 0.96)
            }
        }
        var lift: CGFloat { self == .leap ? -20 : 0 }
        var motion: Animation {
            switch self {
            case .stand: .spring(response: 0.36, dampingFraction: 0.56)
            case .crouch: .easeOut(duration: 0.12)
            case .leap: .spring(response: 0.26, dampingFraction: 0.72)
            case .land: .easeIn(duration: 0.14)
            }
        }
    }

    var body: some View {
        let still = still
        Button { taps += 1 } label: {
            Image("Dida").resizable().scaledToFit().frame(height: height)
                .phaseAnimator(still ? [Hop.stand] : Hop.allCases, trigger: taps + arrivals) { dida, hop in
                    dida.scaleEffect(hop.squash, anchor: .bottom).offset(y: hop.lift)
                } animation: { $0.motion }
        }
        .buttonStyle(.plain)
        .visualEffect { dida, place in
            let top = Double(place.frame(in: .scrollView).minY)
            // Upright until the page really moves, wherever the safe area ends.
            let lean = still ? 0 : top < 0 ? max(-7, top / 20) : min(5, max(0, top - 120) / 20)
            return dida.rotationEffect(.degrees(lean), anchor: .bottom)
        }
        .sensoryFeedback(.impact(flexibility: .soft), trigger: taps)
        .accessibilityLabel("Dida")
    }
}
