import BackgroundTasks
import GoogleSignIn
import SwiftUI
import UserNotifications
import WidgetKit

// Holds a destination until the screen can show it. A widget tap that launches
// the app arrives before SwiftUI has a view to hand the URL to.
@MainActor final class Router: ObservableObject {
    static let shared = Router()
    @Published var pending: DidaRoute?
    private var launch: (url: URL, date: Date)?

    func launched(with url: URL) {
        launch = (url, Date())
        pending = DidaRoute(url)
    }

    func open(_ url: URL) {
        // iOS may also deliver the launch URL through onOpenURL. Open it once.
        if let launch, launch.url == url, Date().timeIntervalSince(launch.date) < 3 { return }
        if let route = DidaRoute(url) { pending = route }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        if let url = options.urlContexts.first(where: { $0.url.scheme?.lowercased() == "dida" })?.url {
            Router.shared.launched(with: url)
        }
        return UISceneConfiguration(name: nil, sessionRole: session.role)
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        DispatchQueue.main.async {
            Router.shared.pending = .photos
            completionHandler()
        }
    }
}

@main struct DidaApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @Environment(\.scenePhase) private var phase

    init() {
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-DidaSample") { BriefCache.publish(.sample) }
        #endif
    }

    var body: some Scene {
        WindowGroup {
            LibraryScreen()
                .tint(.pine)
                .preferredColorScheme(ProcessInfo.processInfo.arguments.contains("-DidaDark") ? .dark : nil)
        }
        .onChange(of: phase) { _, current in if current == .background { Background.schedule() } }
        .backgroundTask(.appRefresh(Background.id)) { await Background.refresh() }
    }
}

// Keeps the widget current without opening the app. iOS picks the actual time.
enum Background {
    static let id = "com.relioptic.dida.brief"

    static func schedule() {
        let request = BGAppRefreshTaskRequest(identifier: id)
        request.earliestBeginDate = Date(timeIntervalSinceNow: 1800)
        try? BGTaskScheduler.shared.submit(request)
    }

    @MainActor static func refresh() async {
        schedule()
        Today.publishCount()
        guard GIDSignIn.sharedInstance.hasPreviousSignIn(),
              let user = try? await GIDSignIn.sharedInstance.restorePreviousSignIn() else { return }
        let day = Today.key(Date())
        guard let data = try? await GoogleDrive(user: user).brief(day: day),
              let brief = DailyBrief.parse(data), brief.day == day else { return }
        BriefCache.publish(brief)
    }
}

extension BriefCache {
    static func publish(_ brief: DailyBrief) {
        guard (try? save(brief)) != nil else { return }
        WidgetCenter.shared.reloadTimelines(ofKind: widgetKind)
    }
    static func clear() {
        if let file { try? FileManager.default.removeItem(at: file) }
        WidgetCenter.shared.reloadTimelines(ofKind: widgetKind)
    }
}
