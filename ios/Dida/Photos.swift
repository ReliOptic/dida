import AppIntents
import Photos
import SwiftUI
import UserNotifications

enum Today {
    static func key(_ date: Date) -> String {
        let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
    }

    static var allowed: Bool {
        [.limited, .authorized].contains(PHPhotoLibrary.authorizationStatus(for: .readWrite))
    }

    static func images() -> [PHAsset] {
        guard allowed, let range = Calendar.current.dateInterval(of: .day, for: Date()) else { return [] }
        let options = PHFetchOptions()
        options.predicate = NSPredicate(format: "creationDate >= %@ AND creationDate < %@",
                                        range.start as NSDate, range.end as NSDate)
        options.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: false)]
        let assets = PHAsset.fetchAssets(with: .image, options: options)
        return assets.objects(at: IndexSet(integersIn: 0..<assets.count))
    }
}

struct TodayPhotosIntent: AppIntent {
    static let title: LocalizedStringResource = "오늘 사진 확인"
    static let description = IntentDescription("오늘 찍은 사진이 있으면 Dida에서 고를 수 있도록 알립니다.")

    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard Today.allowed else { return .result(dialog: "먼저 Dida에서 사진 접근을 허용하세요.") }
        let count = Today.images().count
        guard count > 0 else { return .result(dialog: "오늘 찍은 사진이 없어요.") }
        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        guard [.authorized, .provisional].contains(settings.authorizationStatus) else {
            return .result(dialog: "Dida에서 단축어 알림을 허용하세요.")
        }
        let note = UNMutableNotificationContent()
        note.title = "오늘 담을 사진을 골라 보세요"
        note.body = "사진 \(count)장 중 남길 사진만 Drive에 보관할 수 있어요."
        note.sound = .default
        note.userInfo = ["route": "photos"]
        try await center.add(UNNotificationRequest(identifier: "today-photos", content: note, trigger: nil))
        return .result(dialog: "오늘 사진을 확인했어요.")
    }
}

struct DidaShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: TodayPhotosIntent(), phrases: ["\(.applicationName) 오늘 사진 확인"],
                    shortTitle: "오늘 사진 확인", systemImageName: "photo.on.rectangle.angled")
    }
}

struct Tile: View {
    let asset: PHAsset
    let included: Bool
    @State private var thumbnail: UIImage?
    @State private var request: PHImageRequestID?

    var body: some View {
        Color.secondary.opacity(0.08).aspectRatio(1, contentMode: .fit)
            .overlay {
                if let image = thumbnail {
                    Image(uiImage: image).resizable().scaledToFill().opacity(included ? 1 : 0.42)
                } else {
                    Image(systemName: "photo")
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 12))
            .overlay(alignment: .bottomTrailing) {
                Image(systemName: included ? "checkmark.circle.fill" : "circle")
                    .symbolRenderingMode(.palette).foregroundStyle(.white, Color.pine)
                    .font(.title2).shadow(radius: 2).padding(7)
            }
            .onAppear {
                let options = PHImageRequestOptions()
                options.isNetworkAccessAllowed = true
                request = PHImageManager.default().requestImage(for: asset, targetSize: CGSize(width: 360, height: 360),
                    contentMode: .aspectFill, options: options) { image, _ in
                        if let image { thumbnail = image }
                    }
            }
            .onDisappear {
                if let request { PHImageManager.default().cancelImageRequest(request) }
            }
    }
}
