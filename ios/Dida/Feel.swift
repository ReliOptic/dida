import CoreHaptics
import SwiftUI

// Springs and taps taken from github.com/bilalgursen/liquid-glass (MIT,
// Bilal Abdullah Gürşen). The kit writes a spring as omega and zeta.
// SwiftUI takes response = 2π / omega and dampingFraction = zeta.
enum Feel {
    static let press = Animation.spring(response: 2 * .pi / 16, dampingFraction: 0.6)
    static let settle = Animation.spring(response: 0.4, dampingFraction: 0.85)
}

// Patterns follow the motion: the second beat of `merge` lands when the
// merge spring first reaches its target.
@MainActor final class Haptics {
    enum Pattern {
        case merge, refuse
        var beats: [(time: Double, intensity: Float, sharpness: Float)] {
            switch self {
            case .merge: [(0, 0.5, 0.4), (0.253, 0.8, 0.25)]
            case .refuse: [(0, 0.7, 0.7), (0.12, 0.5, 0.7)]
            }
        }
    }
    static let shared = Haptics()
    private var engine: CHHapticEngine?

    func play(_ pattern: Pattern) {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics else { return }
        do {
            let engine = try engine ?? CHHapticEngine()
            engine.isAutoShutdownEnabled = true
            self.engine = engine
            try engine.start()
            let events = pattern.beats.map { beat in
                CHHapticEvent(eventType: .hapticTransient, parameters: [
                    CHHapticEventParameter(parameterID: .hapticIntensity, value: beat.intensity),
                    CHHapticEventParameter(parameterID: .hapticSharpness, value: beat.sharpness),
                ], relativeTime: beat.time)
            }
            try engine.makePlayer(with: CHHapticPattern(events: events, parameters: [])).start(atTime: CHHapticTimeImmediate)
        } catch {
            // A tap is an extra. The screen already says what happened.
            engine = nil
        }
    }
}
