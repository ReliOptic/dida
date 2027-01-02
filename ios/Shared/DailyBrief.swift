import Foundation

enum DidaRoute: Equatable {
    case photos, today, open(URL)

    static let photosURL = URL(string: "dida://photos")!
    static let briefURL = URL(string: "dida://brief?day=today")!

    static func destination(_ raw: String) -> URL? {
        guard raw.utf16.count <= 4096, !raw.contains("\\"),
              raw.rangeOfCharacter(from: .whitespacesAndNewlines.union(.controlCharacters)) == nil,
              let parts = URLComponents(string: raw), let host = parts.host, !host.isEmpty,
              parts.user == nil, parts.password == nil else { return nil }
        switch parts.scheme?.lowercased() {
        case "https": return parts.url
        case "obsidian" where host == "open" && parts.path.isEmpty && parts.port == nil:
            guard parts.queryItems?.contains(where: { $0.name == "file" && !($0.value ?? "").isEmpty }) == true else { return nil }
            return parts.url
        default: return nil
        }
    }

    static func link(to raw: String) -> URL? {
        guard destination(raw) != nil else { return nil }
        var parts = URLComponents()
        parts.scheme = "dida"
        parts.host = "open"
        parts.queryItems = [URLQueryItem(name: "url", value: raw)]
        return parts.url
    }

    init?(_ url: URL) {
        guard let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.scheme?.lowercased() == "dida", parts.user == nil, parts.password == nil,
              parts.port == nil, parts.fragment == nil, parts.path.isEmpty else { return nil }
        let query = parts.queryItems ?? []
        switch parts.host?.lowercased() {
        case "photos" where query.isEmpty: self = .photos
        case "brief" where query == [URLQueryItem(name: "day", value: "today")]: self = .today
        case "open" where query.count == 1 && query[0].name == "url":
            guard let raw = query[0].value, let target = Self.destination(raw) else { return nil }
            self = .open(target)
        default: return nil
        }
    }
}

struct DailyBrief: Codable {
    struct Item: Codable, Identifiable {
        let id, title, kind, excerpt, platformLabel, launchUrl: String
    }
    let day, updatedAt, summary: String
    let counts: [String: Int]
    let items: [Item]

    static func key(_ date: Date) -> String {
        let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
    }

    static func date(_ raw: String) -> Date? {
        let timestamp = ISO8601DateFormatter()
        if raw.contains(".") { timestamp.formatOptions.insert(.withFractionalSeconds) }
        return timestamp.date(from: raw)
    }

    static func parse(_ data: Data) -> DailyBrief? {
        guard let value = try? JSONDecoder().decode(Self.self, from: data) else { return nil }
        let date = DateFormatter()
        date.locale = Locale(identifier: "en_US_POSIX")
        date.calendar = Calendar(identifier: .gregorian)
        date.dateFormat = "yyyy-MM-dd"
        guard let day = date.date(from: value.day), date.string(from: day) == value.day,
              self.date(value.updatedAt) != nil else { return nil }
        var seen = Set<String>()
        for item in value.items {
            guard [item.id, item.title, item.kind, item.platformLabel].allSatisfy({
                !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            }), seen.insert(item.id).inserted, DidaRoute.destination(item.launchUrl) != nil else { return nil }
        }
        // counts describes what was collected (photos, files, links), not item.kind.
        guard value.counts.allSatisfy({ !$0.key.isEmpty && $0.value >= 0 }) else { return nil }
        return value
    }
}

enum BriefCache {
    static let widgetKind = "DidaDailyBrief"
    static var file: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.relioptic.dida")?
            .appendingPathComponent("daily-brief.json")
    }
    static func load(from file: URL? = BriefCache.file) -> DailyBrief? {
        guard let file, let data = try? Data(contentsOf: file) else { return nil }
        return DailyBrief.parse(data)
    }
    static func save(_ brief: DailyBrief, to file: URL? = BriefCache.file) throws {
        guard let file else { throw CocoaError(.fileNoSuchFile) }
        try JSONEncoder().encode(brief).write(to: file, options: .atomic)
    }
}

// How many photos today's review would offer. Shared with the widget only.
struct PhotoCount: Codable, Equatable {
    let day: String
    let count: Int

    private static var file: URL? {
        BriefCache.file?.deletingLastPathComponent().appendingPathComponent("today-photos.json")
    }
    static func load() -> PhotoCount? {
        guard let file, let data = try? Data(contentsOf: file) else { return nil }
        return try? JSONDecoder().decode(Self.self, from: data)
    }
    func save() throws {
        guard let file = Self.file else { throw CocoaError(.fileNoSuchFile) }
        try JSONEncoder().encode(self).write(to: file, options: .atomic)
    }
}

#if DEBUG
extension DailyBrief {
    static var sample: DailyBrief {
        DailyBrief(day: key(Date()), updatedAt: ISO8601DateFormatter().string(from: Date()),
                   summary: "1 photo, 1 file, 1 link", counts: ["photos": 1, "files": 1, "links": 1], items: [
            .init(id: "sample-1", title: "How squirrels store acorns", kind: "local", excerpt: "Scatter hoarding, explained",
                  platformLabel: "en.wikipedia.org", launchUrl: "https://en.wikipedia.org/wiki/Hoarding_(animal_behavior)"),
            .init(id: "sample-2", title: "Meetup agenda.pdf", kind: "drive", excerpt: "",
                  platformLabel: "Google Drive", launchUrl: "https://drive.google.com/open?id=sample"),
            .init(id: "sample-3", title: "Muir Woods.heic", kind: "drive", excerpt: "",
                  platformLabel: "Google Drive", launchUrl: "https://drive.google.com/open?id=photo")
        ])
    }
}
#endif
