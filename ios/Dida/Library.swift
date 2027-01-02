import GoogleSignIn
import Photos
import SwiftUI
import UserNotifications

@MainActor @Observable final class Library {
    var photos: [PHAsset] = []
    var excluded: Set<String> = []
    var authorized = Today.allowed
    var user: GIDGoogleUser?
    var busy = false
    var progress: (done: Int, total: Int)?
    var status = ""
    var day = Date()
    var brief: DailyBrief?
    var markdown = ""

    var linked: Bool {
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-DidaConnected") { return true }
        #endif
        return user != nil
    }

    var chosen: [PHAsset] { photos.filter { !excluded.contains($0.localIdentifier) } }

    func refresh() {
        authorized = Today.allowed
        photos = Today.images()
        excluded.formIntersection(photos.map(\.localIdentifier))
        if authorized { Today.publishCount(photos.count) }
    }

    func restore() async {
        guard GIDSignIn.sharedInstance.hasPreviousSignIn() else { return }
        busy = true
        user = try? await GIDSignIn.sharedInstance.restorePreviousSignIn()
        busy = false
    }

    private func perform(_ operation: @escaping @MainActor () async throws -> Void) async {
        guard !busy else { return }
        busy = true
        status = ""
        defer { busy = false; progress = nil }
        do { try await operation() } catch {
            if (error as? GIDSignInError)?.code != .canceled { status = error.localizedDescription }
        }
    }

    func allowPhotos() async {
        await perform { [self] in
            _ = await PHPhotoLibrary.requestAuthorization(for: .readWrite)
            refresh()
            if !authorized { status = "You can allow photo access in Settings" }
        }
    }

    func allowNotifications() async {
        await perform { [self] in
            let ok = try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
            status = ok ? "Automate “Check today’s photos” in Shortcuts" : "Allow notifications in Settings"
        }
    }

    func connect(readingBrief: Bool) async {
        await perform { [self] in
            user = try await GoogleDrive.login()
            if readingBrief { try await load() }
        }
    }

    func disconnect() {
        GIDSignIn.sharedInstance.signOut()
        BriefCache.clear()
        user = nil
        brief = nil
        markdown = ""
        status = ""
    }

    // The cached brief appears at once. Drive then replaces it if it changed.
    func showBrief() async {
        let key = Today.key(day)
        let cached = BriefCache.load()
        brief = cached?.day == key ? cached : nil
        markdown = ""
        guard user != nil else { return }
        await perform { [self] in try await load() }
    }

    private func load() async throws {
        guard let user else { return }
        let key = Today.key(day)
        guard let data = try await GoogleDrive(user: user).brief(day: key) else {
            brief = nil
            return
        }
        guard let found = DailyBrief.parse(data), found.day == key else {
            brief = nil
            markdown = String(decoding: data, as: UTF8.self)
            return
        }
        brief = found
        if key == Today.key(Date()) { BriefCache.publish(found) }
    }

    func send() async {
        guard let user else { return }
        let selection = chosen
        let today = Today.key(Date())
        guard selection.allSatisfy({ $0.creationDate.map(Today.key) == today }) else {
            refresh()
            status = "It’s a new day. Check your photos again"
            return
        }
        await perform { [self] in
            let drive = GoogleDrive(user: user)
            progress = (0, selection.count)
            let folder = try await drive.destination(day: today)
            var saved = 0
            for (index, asset) in selection.enumerated() {
                if try await drive.upload(asset, day: today, parent: folder) { saved += 1 }
                excluded.insert(asset.localIdentifier)
                progress = (index + 1, selection.count)
            }
            let known = selection.count - saved
            status = "\(saved) saved" + (known > 0 ? " · \(known) already in Drive" : "")
        }
    }
}
