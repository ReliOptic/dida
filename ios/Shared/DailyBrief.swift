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

    static func parse(_ data: Data) -> DailyBrief? {
        guard let value = try? JSONDecoder().decode(Self.self, from: data) else { return nil }
        let date = DateFormatter()
        date.locale = Locale(identifier: "en_US_POSIX")
        date.calendar = Calendar(identifier: .gregorian)
        date.dateFormat = "yyyy-MM-dd"
        let timestamp = ISO8601DateFormatter()
        if value.updatedAt.contains(".") { timestamp.formatOptions.insert(.withFractionalSeconds) }
        guard let day = date.date(from: value.day), date.string(from: day) == value.day,
              timestamp.date(from: value.updatedAt) != nil else { return nil }
        var seen = Set<String>()
        var totals = [String: Int]()
        for item in value.items {
            guard [item.id, item.title, item.kind, item.platformLabel].allSatisfy({
                !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            }), seen.insert(item.id).inserted, DidaRoute.destination(item.launchUrl) != nil else { return nil }
            totals[item.kind, default: 0] += 1
        }
        guard value.counts.allSatisfy({ !$0.key.isEmpty && totals[$0.key, default: 0] == $0.value }),
              totals.allSatisfy({ value.counts[$0.key] == $0.value }) else { return nil }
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
