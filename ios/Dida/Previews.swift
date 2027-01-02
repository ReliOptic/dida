import LinkPresentation
import PDFKit
import QuickLookThumbnailing
import SwiftUI

enum Medium: Int {
    case photo, video, document, link, note

    init(_ item: DailyBrief.Item) {
        switch (item.title as NSString).pathExtension.lowercased() {
        case "jpg", "jpeg", "png", "heic", "heif", "gif", "webp": self = .photo
        case "mov", "mp4", "m4v": self = .video
        default:
            self = item.kind == "drive" ? .document : ["obsidian", "notion", "slack"].contains(item.kind) ? .note : .link
        }
    }
}

struct Preview {
    var image: UIImage?
    var icon: UIImage?
    var pages: Int?
}

// What an item looks like, made on the phone: Drive files through the signed-in
// account, PDFs from their own first page, links from what the site publishes.
@MainActor final class Previews {
    static let shared = Previews()
    private var made: [String: Preview] = [:]
    private var making: [String: Task<Preview?, Never>] = [:]

    func cached(_ item: DailyBrief.Item) -> Preview? { made[item.id] }

    func preview(of item: DailyBrief.Item, drive: GoogleDrive?) async -> Preview? {
        if let ready = made[item.id] { return ready }
        if let running = making[item.id] { return await running.value }
        let task = Task { () -> Preview? in
            #if DEBUG
            if item.id.hasPrefix("sample-"), Medium(item) != .link { return await Sample.preview(of: item) }
            #endif
            if let id = Self.driveFile(item.launchUrl) { return try? await drive?.preview(id) }
            // Notes open behind their own sign-in, so there is nothing public to show.
            guard Medium(item) == .link, let url = URL(string: item.launchUrl), url.scheme == "https" else { return nil }
            return await Self.site(url)
        }
        making[item.id] = task
        let result = await task.value
        making[item.id] = nil
        if let result {
            if made.count > 120 { made.removeAll() }
            made[item.id] = result
        }
        return result
    }

    func clear() { made.removeAll() }

    static func driveFile(_ raw: String) -> String? {
        guard let parts = URLComponents(string: raw), parts.host == "drive.google.com", parts.path == "/open" else { return nil }
        return parts.queryItems?.first { $0.name == "id" }?.value
    }

    private static func site(_ url: URL) async -> Preview? {
        let provider = LPMetadataProvider()
        provider.timeout = 12
        guard let found = try? await provider.startFetchingMetadata(for: url) else { return nil }
        async let image = load(found.imageProvider)
        async let icon = load(found.iconProvider)
        let result = await Preview(image: image, icon: icon)
        return result.image == nil && result.icon == nil ? nil : result
    }

    private static func load(_ provider: NSItemProvider?) async -> UIImage? {
        guard let provider, provider.canLoadObject(ofClass: UIImage.self) else { return nil }
        let image: UIImage? = await withCheckedContinuation { done in
            provider.loadObject(ofClass: UIImage.self) { object, _ in done.resume(returning: object as? UIImage) }
        }
        return await image?.byPreparingThumbnail(ofSize: fitted(image?.size ?? .zero))
    }

    nonisolated static func fitted(_ size: CGSize, to limit: CGFloat = 1200) -> CGSize {
        let scale = min(1, limit / max(size.width, size.height, 1))
        return CGSize(width: max(1, size.width * scale), height: max(1, size.height * scale))
    }

    // First page and page count, read from the file itself.
    nonisolated static func document(_ file: URL, pdf: Bool) async -> Preview {
        let pages = pdf ? PDFDocument(url: file)?.pageCount : nil
        let request = QLThumbnailGenerator.Request(fileAt: file, size: CGSize(width: 400, height: 520), scale: 2,
                                                   representationTypes: .thumbnail)
        let image = try? await QLThumbnailGenerator.shared.generateBestRepresentation(for: request).uiImage
        return Preview(image: image ?? (pdf ? PDFDocument(url: file)?.page(at: 0)?
            .thumbnail(of: CGSize(width: 800, height: 1040), for: .cropBox) : nil), pages: pages)
    }
}
