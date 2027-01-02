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
    var loading = false
    var activity: [String: Int] = [:]
    var syncing = false
    var synced: Date?
    var failed = false
    var notifies = false

    // Where the open day's brief lives in Drive, once Drive has confirmed it.
    struct Place { let folder: String?; let shared: Bool }
    var place: Place?

    static let span = 60
    private var recent: [String: DailyBrief] = [:]
    // Days whose brief is missing or from before daily-brief.json, with the count they had.
    private var unread: [String: Int] = [:]
    private var reach = 8
    var gathering = false
    private var reading: Task<Void, Never>?
    private var counted: Date?

    var linked: Bool {
        #if DEBUG
        if Sample.connected { return true }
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

    // Photos here, the open day and the newest counts, without clearing anything
    // on screen. It runs by itself while Dida is open, and from the sync button.
    func sync(asked: Bool = false) async {
        guard !busy, !syncing else { return }
        refresh()
        notifies = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus == .authorized
        guard linked else { return }
        syncing = true
        defer { syncing = false }
        if asked { status = "" }
        #if DEBUG
        if Sample.connected {
            if asked { try? await Task.sleep(for: .seconds(1)) }
            synced = Date()
            return
        }
        #endif
        guard let user else { return }
        await load(Today.key(day), from: GoogleDrive(user: user), quiet: !asked)
        if !failed { await countDays(from: asked ? nil : Calendar.current.date(byAdding: .day, value: -2, to: Date())) }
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
            if (error as? GIDSignInError)?.code != .canceled {
                status = error.localizedDescription
                Haptics.shared.play(.refuse)
            }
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
            notifies = ok
            status = ok ? "Automate “Check today’s photos” in Shortcuts" : "Allow notifications in Settings"
        }
    }

    func connect(readingBrief: Bool) async {
        await perform { [self] in user = try await GoogleDrive.login() }
        guard user != nil else { return }
        if readingBrief { await showBrief() }
        await countDays()
    }

    func disconnect() {
        GIDSignIn.sharedInstance.signOut()
        BriefCache.clear()
        Previews.shared.clear()
        reading?.cancel()
        user = nil
        brief = nil
        markdown = ""
        status = ""
        place = nil
        recent = [:]
        unread = [:]
        reach = 8
        activity = [:]
        counted = nil
        synced = nil
        failed = false
    }

    // What is already on the phone appears at once. Drive then replaces it if it
    // changed. Choosing another day drops the read for the last one.
    func showBrief() async {
        reading?.cancel()
        let key = Today.key(day)
        let cached = BriefCache.load()
        brief = recent[key] ?? (cached?.day == key ? cached : nil)
        markdown = ""
        place = nil
        #if DEBUG
        if Sample.on, brief == nil { brief = Sample.brief(key) }
        if Sample.connected, brief != nil { place = Place(folder: nil, shared: true) }
        #endif
        note(key)
        guard let user else { return }
        status = ""
        loading = true
        let task = Task { await load(key, from: GoogleDrive(user: user)) }
        reading = task
        await task.value
        if reading == task { loading = false }
    }

    private func load(_ key: String, from drive: GoogleDrive, quiet: Bool = false) async {
        do {
            let file = try await drive.brief(day: key)
            guard !Task.isCancelled else { return }
            failed = false
            synced = Date()
            guard Today.key(day) == key else { return }
            guard let file else {
                brief = nil
                recent[key] = nil
                return
            }
            place = Place(folder: file.folder, shared: file.shared)
            guard let found = DailyBrief.parse(file.data), found.day == key else {
                brief = nil
                markdown = String(decoding: file.data, as: UTF8.self)
                return
            }
            brief = found
            recent[key] = found
            note(key)
            if key == Today.key(Date()) { BriefCache.publish(found) }
        } catch {
            guard !Task.isCancelled else { return }
            failed = true
            if !quiet, Today.key(day) == key { status = error.localizedDescription }
        }
    }

    private func note(_ key: String) {
        if let brief, activity[key] ?? 0 < brief.items.count { activity[key] = brief.items.count }
    }

    // Counts from `start` on replace what was known. Earlier days stay.
    func countDays(from start: Date? = nil) async {
        #if DEBUG
        if Sample.on { activity = Sample.activity }
        #endif
        let calendar = Calendar.current
        let start = calendar.startOfDay(for: start ?? counted ?? calendar.date(byAdding: .day, value: -Self.span, to: Date())!)
        guard let user, let found = try? await GoogleDrive(user: user).activity(since: start) else { return }
        let first = Today.key(start)
        activity = activity.filter { $0.key < first }.merging(found.filter { $0.key >= first }) { $1 }
        if start < counted ?? .distantFuture { counted = start }
        note(Today.key(day))
    }

    // Every day read so far that holds something, newest first.
    var kept: [DailyBrief] { recent.values.filter { !$0.items.isEmpty }.sorted { $0.day > $1.day } }

    private var waiting: [String] {
        activity.filter { key, count in count > 0 && max(recent[key]?.items.count ?? 0, unread[key] ?? 0) < count }.keys.sorted(by: >)
    }
    private var held: [String] { activity.filter { $0.value > 0 }.keys.sorted(by: >) }
    var more: Bool { user != nil && !failed && held.count > reach }

    // Reads the briefs behind the library, a few days at a time.
    func gather(more: Bool = false) async {
        #if DEBUG
        if Sample.on { for back in [0, 1, 3, 4] { let key = Sample.day(back); recent[key] = recent[key] ?? Sample.brief(key) } }
        #endif
        guard let user, !gathering else { return }
        gathering = true
        defer { gathering = false }
        if more { reach += 8 }
        let near = Set(held.prefix(reach)), drive = GoogleDrive(user: user)
        await withTaskGroup(of: Void.self) { group in
            for key in waiting where near.contains(key) {
                group.addTask { @MainActor [self] in
                    guard let file = try? await drive.brief(day: key), !Task.isCancelled, self.user != nil else { return }
                    if let found = DailyBrief.parse(file.data), found.day == key { recent[key] = found }
                    unread[key] = activity[key]
                }
            }
        }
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
            Haptics.shared.play(.merge)
        }
    }
}
