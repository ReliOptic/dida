import AppIntents
import Photos
import SwiftUI
import UserNotifications
import WidgetKit

enum Today {
    static func key(_ date: Date) -> String { DailyBrief.key(date) }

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

    static func publishCount(_ count: Int? = nil) {
        let value = PhotoCount(day: key(Date()), count: count ?? images().count)
        guard PhotoCount.load() != value, (try? value.save()) != nil else { return }
        WidgetCenter.shared.reloadTimelines(ofKind: BriefCache.widgetKind)
    }
}

struct TodayPhotosIntent: AppIntent {
    static let title: LocalizedStringResource = "Check today’s photos"
    static let description = IntentDescription("Lets you know when there are photos from today to choose from.")

    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard Today.allowed else { return .result(dialog: "Allow photo access in Dida first.") }
        let count = Today.images().count
        guard count > 0 else { return .result(dialog: "No photos from today.") }
        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        guard [.authorized, .provisional].contains(settings.authorizationStatus) else {
            return .result(dialog: "Allow notifications in Dida.")
        }
        let note = UNMutableNotificationContent()
        note.title = "Pick today’s keepers"
        note.body = "\(count == 1 ? "1 photo" : "\(count) photos") from today. Only the ones you pick go to Drive."
        note.sound = .default
        note.userInfo = ["route": "photos"]
        try await center.add(UNNotificationRequest(identifier: "today-photos", content: note, trigger: nil))
        return .result(dialog: "Checked today’s photos.")
    }
}

struct DidaShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: TodayPhotosIntent(), phrases: ["Check today’s photos in \(.applicationName)"],
                    shortTitle: "Check today’s photos", systemImageName: "photo.on.rectangle.angled")
    }
}

struct Tile: View {
    let asset: PHAsset
    let included: Bool
    @State private var thumbnail: UIImage?
    @State private var request: PHImageRequestID?

    var body: some View {
        Color.tile.aspectRatio(1, contentMode: .fit)
            .overlay {
                if let image = thumbnail {
                    Image(uiImage: image).resizable().scaledToFill().opacity(included ? 1 : 0.32)
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            .overlay(alignment: .bottomTrailing) {
                Image(systemName: "checkmark").font(.footnote.weight(.semibold))
                    .opacity(included ? 1 : 0)
                    .frame(width: 32, height: 32).glass(in: Circle()).padding(8)
            }
            .contentShape(Rectangle())
            .onAppear {
                let options = PHImageRequestOptions()
                options.isNetworkAccessAllowed = true
                request = PHImageManager.default().requestImage(for: asset, targetSize: CGSize(width: 600, height: 600),
                    contentMode: .aspectFill, options: options) { image, _ in
                        if let image { thumbnail = image }
                    }
            }
            .onDisappear {
                if let request { PHImageManager.default().cancelImageRequest(request) }
            }
    }
}
