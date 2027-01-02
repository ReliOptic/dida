import SwiftUI
import WidgetKit

struct BriefEntry: TimelineEntry {
    let date: Date
    let brief: DailyBrief?
}

struct BriefProvider: TimelineProvider {
    func placeholder(in context: Context) -> BriefEntry { BriefEntry(date: Date(), brief: nil) }

    private func current() -> BriefEntry {
        let now = Date()
        let day = DailyBrief.key(now)
        let cached = BriefCache.load()
        return BriefEntry(date: now, brief: cached?.day == day ? cached : nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (BriefEntry) -> Void) {
        completion(current())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<BriefEntry>) -> Void) {
        let entry = current()
        let midnight = Calendar.current.dateInterval(of: .day, for: entry.date)!.end
        completion(Timeline(entries: [entry], policy: .after(min(midnight, entry.date.addingTimeInterval(1800)))))
    }
}

@main struct DidaWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: BriefCache.widgetKind, provider: BriefProvider()) { entry in
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Link(destination: DidaRoute.briefURL) {
                        Label("데일리 브리프", systemImage: "newspaper").font(.headline)
                    }
                    Spacer()
                    Link(destination: DidaRoute.photosURL) {
                        Label("오늘 사진", systemImage: "photo").font(.caption.bold())
                    }
                }
                if let brief = entry.brief {
                    Text(brief.summary).font(.caption).foregroundStyle(.secondary).lineLimit(1).privacySensitive()
                    ForEach(brief.items.prefix(2)) { item in
                        if let url = DidaRoute.link(to: item.launchUrl) {
                            Link(destination: url) {
                                HStack {
                                    Text(item.title).font(.subheadline)
                                    Spacer()
                                    Text(item.platformLabel).font(.caption).foregroundStyle(.secondary)
                                }.lineLimit(1).privacySensitive()
                            }
                        }
                    }
                } else {
                    Spacer()
                    Text("오늘의 브리프를 기다리고 있어요").font(.subheadline).foregroundStyle(.secondary)
                }
                Spacer(minLength: 0)
            }
            .containerBackground(.background, for: .widget)
            .widgetURL(DidaRoute.briefURL)
        }
        .configurationDisplayName("Dida")
        .description("오늘 모인 자료를 확인하고 원본을 엽니다.")
        .supportedFamilies([.systemMedium])
    }
}
