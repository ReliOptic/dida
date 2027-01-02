import SwiftUI
import WidgetKit

struct BriefEntry: TimelineEntry {
    let date: Date
    let brief: DailyBrief?
    let photos: Int?
}

struct BriefProvider: TimelineProvider {
    func placeholder(in context: Context) -> BriefEntry { BriefEntry(date: Date(), brief: nil, photos: nil) }

    private func current() -> BriefEntry {
        let now = Date()
        let day = DailyBrief.key(now)
        let cached = BriefCache.load(), photos = PhotoCount.load()
        return BriefEntry(date: now, brief: cached?.day == day ? cached : nil,
                          photos: photos?.day == day ? photos?.count : nil)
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

struct BriefWidgetView: View {
    let entry: BriefEntry
    @Environment(\.colorScheme) private var scheme
    private var dark: Bool { scheme == .dark }
    private var ink: Color { dark ? Color(red: 0.95, green: 0.93, blue: 0.89) : Color(red: 0.09, green: 0.2, blue: 0.17) }
    private var sage: Color { dark ? Color(red: 0.23, green: 0.30, blue: 0.26) : Color(red: 0.725, green: 0.784, blue: 0.706) }

    var body: some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 16) {
                    Link(destination: DidaRoute.briefURL) { figure(entry.brief?.items.count, "Brief") }
                    Link(destination: DidaRoute.photosURL) { figure(entry.photos, "Photos") }
                }
                Spacer(minLength: 8)
                if let brief = entry.brief {
                    ForEach(brief.items.prefix(3)) { item in
                        if let url = DidaRoute.link(to: item.launchUrl) {
                            Link(destination: url) {
                                HStack(spacing: 4) {
                                    Text(item.title).font(.footnote.weight(.medium))
                                    Image(systemName: "arrow.up.right").font(.caption2).opacity(0.6)
                                    Spacer(minLength: 0)
                                }
                                .lineLimit(1).frame(height: 24).privacySensitive()
                            }
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            Image("DidaSmall").resizable().scaledToFit().frame(maxHeight: .infinity)
                .padding(.bottom, -16).accessibilityHidden(true)
        }
        .foregroundStyle(ink)
        .containerBackground(sage, for: .widget)
        .widgetURL(DidaRoute.briefURL)
    }

    private func figure(_ count: Int?, _ label: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 4) {
            Text(label).font(.footnote.weight(.medium)).opacity(0.72)
            Text(count.map(String.init) ?? "–").font(.title2.weight(.semibold)).monospacedDigit()
        }
        .accessibilityElement(children: .combine)
    }
}

@main struct DidaWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: BriefCache.widgetKind, provider: BriefProvider()) { BriefWidgetView(entry: $0) }
            .configurationDisplayName("Dida")
            .description("See what you saved today and open the original.")
            .supportedFamilies([.systemMedium])
    }
}
