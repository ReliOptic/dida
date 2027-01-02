import GoogleSignIn
import Photos
import SwiftUI
import UserNotifications
import WidgetKit

extension Color {
    static let pine = Color(red: 0.11, green: 0.25, blue: 0.22)
}

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        DispatchQueue.main.async {
            NotificationCenter.default.post(name: .init("ReviewToday"), object: nil)
            completionHandler()
        }
    }
}

@main struct DidaApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    var body: some Scene {
        WindowGroup {
            LibraryScreen()
                .tint(.pine)
                .preferredColorScheme(.light)
        }
    }
}

struct LibraryScreen: View {
    @Environment(\.scenePhase) private var phase
    @Environment(\.openURL) private var openURL
    @State private var pendingRoute: DidaRoute?
    @State private var photos: [PHAsset] = []
    @State private var excluded: Set<String> = []
    @State private var authorized = false
    @State private var user: GIDGoogleUser?
    @State private var busy = false
    @State private var showingBrief = false
    @State private var status = ""
    @State private var briefDay = Date()
    @State private var text = ""
    private var chosen: [PHAsset] { photos.filter { !excluded.contains($0.localIdentifier) } }

    var body: some View {
        VStack(spacing: 16) {
            HStack {
                if authorized || showingBrief {
                    Image("DidaPortrait").resizable().scaledToFit().frame(width: 56, height: 56).accessibilityHidden(true)
                }
                VStack(alignment: .leading, spacing: 4) {
                    Text("Dida").font(.system(size: 31, weight: .bold, design: .serif))
                    Text(user?.profile?.email ?? "Google Drive 연결 전").font(.caption).lineLimit(1)
                }.foregroundStyle(Color.pine)
                Spacer()
                Menu {
                    if user != nil {
                        Button("Google 로그아웃") {
                            GIDSignIn.sharedInstance.signOut()
                            if let file = BriefCache.file { try? FileManager.default.removeItem(at: file) }
                            WidgetCenter.shared.reloadTimelines(ofKind: BriefCache.widgetKind)
                            user = nil
                            text = ""
                            status = ""
                        }
                    } else {
                        Button("Google Drive 연결") { connect() }
                    }
                    Button("단축어 알림 허용") {
                        start {
                            let ok = try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
                            status = ok ? "단축어 앱의 개인용 자동화에 ‘오늘 사진 확인’을 추가하세요." : "설정에서 알림을 허용하세요."
                        }
                    }
                    Link("사진 및 알림 설정", destination: URL(string: UIApplication.openSettingsURLString)!)
                } label: { Image(systemName: "ellipsis.circle").font(.title2).frame(width: 44, height: 44) }
            }
            Picker("보기", selection: $showingBrief) {
                Text("오늘 사진").tag(false)
                Text("데일리 브리프").tag(true)
            }.pickerStyle(.segmented)
            if !status.isEmpty || busy {
                HStack {
                    if busy { ProgressView() }
                    Text(status).font(.callout).foregroundStyle(Color.pine)
                }.frame(maxWidth: .infinity, alignment: .leading)
            }
            if showingBrief { reportView } else { photoView }
        }
        .padding(.horizontal, 20).padding(.vertical, 12)
        .background(Color(red: 0.979, green: 0.964, blue: 0.925).ignoresSafeArea())
        .disabled(busy)
        .task {
            refresh()
            if GIDSignIn.sharedInstance.hasPreviousSignIn() {
                busy = true
                user = try? await GIDSignIn.sharedInstance.restorePreviousSignIn()
                busy = false
                if showingBrief && pendingRoute == nil { readBrief() }
            }
        }
        .onOpenURL { url in
            guard url.scheme?.lowercased() == "dida" else {
                _ = GIDSignIn.sharedInstance.handle(url)
                return
            }
            if let route = DidaRoute(url) { navigate(route) }
        }
        .onChange(of: busy) { _, working in
            if !working, let route = pendingRoute {
                pendingRoute = nil
                navigate(route)
            }
        }
        .onChange(of: phase) { _, current in if current == .active && !busy { refresh() } }
        .onChange(of: showingBrief) { _, selected in
            status = ""
            if selected && user != nil { readBrief() } else { refresh() }
        }
        .onReceive(NotificationCenter.default.publisher(for: .init("ReviewToday"))) { _ in
            if !busy { showingBrief = false; refresh() }
        }
    }

    private func navigate(_ route: DidaRoute) {
        if busy { pendingRoute = route; return }
        switch route {
        case .photos:
            showingBrief = false
            refresh()
        case .today:
            briefDay = Date()
            showingBrief = true
        case .open(let target):
            openURL(target)
        }
    }

    @ViewBuilder private var photoView: some View {
        if !authorized {
            Spacer()
            Image("DidaPortrait")
                .resizable().scaledToFit()
                .frame(maxHeight: 242)
                .accessibilityLabel("도토리를 든 디다")
            Text("오늘 찍은 사진을 모아 볼까요?").font(.title3.bold()).foregroundStyle(Color.pine)
            Text("허용한 사진을 이 기기에서 보여 드려요.\n보관을 누르면 고른 사진만 Drive로 보냅니다.")
                .multilineTextAlignment(.center).font(.subheadline).foregroundStyle(.secondary)
            action("사진 접근 허용") {
                start {
                    _ = await PHPhotoLibrary.requestAuthorization(for: .readWrite)
                    refresh()
                    if !authorized { status = "오른쪽 위 메뉴에서 사진 권한을 변경할 수 있어요." }
                }
            }
            Spacer()
        } else if photos.isEmpty {
            ContentUnavailableView("오늘 사진이 없어요", systemImage: "camera",
                                   description: Text("사진 접근을 제한했다면 설정에서 사진을 더 선택할 수 있어요."))
        } else {
            HStack {
                Text("\(photos.count)장 중 \(chosen.count)장 선택").font(.headline)
                Spacer()
                Button(chosen.isEmpty ? "전체 선택" : "모두 해제") {
                    excluded = chosen.isEmpty ? [] : Set(photos.map(\.localIdentifier))
                }
            }
            ScrollView {
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 7), count: 3), spacing: 7) {
                    ForEach(photos, id: \.localIdentifier) { asset in
                        let id = asset.localIdentifier
                        Button {
                            if !excluded.insert(id).inserted { excluded.remove(id) }
                        } label: { Tile(asset: asset, included: !excluded.contains(id)) }
                        .buttonStyle(.plain)
                        .accessibilityLabel("사진 \(asset.creationDate?.formatted() ?? "")")
                        .accessibilityValue(excluded.contains(id) ? "제외" : "선택")
                    }
                }
            }.refreshable { refresh() }
            Text("빼려는 사진을 누르세요. 원본은 iPhone에 남아요.").font(.footnote).foregroundStyle(.secondary)
            if user == nil { action("Google Drive 연결") { connect() } }
            else { action("\(chosen.count)장 Drive에 보관") { sendPhotos() }.disabled(chosen.isEmpty) }
        }
    }

    private var reportView: some View {
        VStack {
            DatePicker("보관 날짜", selection: $briefDay, in: ...Date(), displayedComponents: .date)
                .onChange(of: briefDay) { _, _ in if user != nil { readBrief() } }
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    ForEach(Array(text.components(separatedBy: "\n").enumerated()), id: \.offset) { _, line in
                        if line.hasPrefix("#") {
                            Text(line.drop(while: { $0 == "#" || $0 == " " })).font(.headline).padding(.top, 8)
                        } else if !line.isEmpty {
                            Text((try? AttributedString(markdown: line.replacingOccurrences(of: "- [", with: "["))) ?? AttributedString(line))
                        }
                    }
                }.frame(maxWidth: .infinity, alignment: .leading)
            }
            if user != nil { action("브리프 새로 고침") { readBrief() } }
            else { action("Google Drive 연결") { connect() } }
        }
    }

    private func action(_ title: String, handler: @escaping () -> Void) -> some View {
        Button(action: handler) { Text(title).fontWeight(.semibold).frame(maxWidth: .infinity).padding(.vertical, 6) }
            .buttonStyle(.borderedProminent).controlSize(.large)
    }

    private func refresh() {
        authorized = Today.allowed
        photos = Today.images()
        excluded.formIntersection(photos.map(\.localIdentifier))
    }

    private func start(_ operation: @escaping @MainActor () async throws -> Void) {
        guard !busy else { return }
        busy = true
        status = ""
        Task { @MainActor in
            defer { busy = false }
            do { try await operation() } catch { status = error.localizedDescription }
        }
    }

    private func connect() {
        start {
            user = try await GoogleDrive.login()
            if showingBrief, let user { try await loadBrief(user) }
        }
    }

    private func loadBrief(_ user: GIDGoogleUser) async throws {
        let day = Today.key(briefDay)
        let raw = try await GoogleDrive(user: user).brief(day: day)
        guard let brief = DailyBrief.parse(Data(raw.utf8)), brief.day == day else {
            text = raw
            return
        }
        text = ([brief.summary] + brief.items.map { $0.title }).joined(separator: "\n")
        if day == Today.key(Date()), (try? BriefCache.save(brief)) != nil {
            WidgetCenter.shared.reloadTimelines(ofKind: BriefCache.widgetKind)
        }
    }

    private func readBrief() {
        guard !busy, let user else { return }
        text = ""
        start { try await loadBrief(user) }
    }

    private func sendPhotos() {
        guard let user else { return }
        let selection = chosen
        let day = Today.key(Date())
        guard selection.allSatisfy({ $0.creationDate.map(Today.key) == day }) else {
            refresh()
            status = "날짜가 바뀌었어요. 오늘 사진을 다시 확인해 주세요."
            return
        }
        start {
            let drive = GoogleDrive(user: user)
            let folder = try await drive.destination(day: day)
            var saved = 0
            for (index, asset) in selection.enumerated() {
                status = "\(index + 1) / \(selection.count)장 확인 중"
                if try await drive.upload(asset, day: day, parent: folder) { saved += 1 }
                excluded.insert(asset.localIdentifier)
            }
            status = "\(saved)장 보관 완료 · \(selection.count - saved)장은 이미 보관했어요."
        }
    }
}
