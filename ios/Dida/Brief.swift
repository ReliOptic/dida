import SwiftUI

struct BriefScreen: View {
    @Bindable var library: Library
    @State private var choosing = false

    private var key: String { Today.key(library.day) }
    private var title: String {
        if Calendar.current.isDateInToday(library.day) { return "Today" }
        if Calendar.current.isDateInYesterday(library.day) { return "Yesterday" }
        return library.day.formatted(.dateTime.weekday(.wide))
    }

    var body: some View {
        Stage(figure: library.brief?.items.count ?? 0, unit: library.brief?.items.count == 1 ? "item" : "items") {
            Button { choosing = true } label: {
                HStack(spacing: 4) {
                    Text(title).font(.title3.weight(.semibold))
                    Image(systemName: "chevron.down").font(.footnote.weight(.semibold)).opacity(0.6)
                }
                .frame(minHeight: 44).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityHint("Opens a calendar")
        } ledge: {
            DayStrip(day: $library.day, activity: library.activity)
        } content: {
            Group {
                if let brief = library.brief, !brief.items.isEmpty {
                    Bento(items: brief.items, library: library)
                } else if !library.markdown.isEmpty {
                    earlier.padding(20).card()
                } else if !library.loading {
                    EmptyDay(library: library)
                }
            }
            .id(key).transition(.opacity)
        }
        .animation(.easeOut(duration: 0.2), value: key)
        .onChange(of: key) { _, _ in Task { await library.showBrief() } }
        .refreshable {
            await library.showBrief()
            await library.countDays()
        }
        .overlay(alignment: .topTrailing) { AccountMenu(library: library) }
        .safeAreaInset(edge: .bottom, spacing: 0) { DriveBanner(library: library, readingBrief: true) }
        .sheet(isPresented: $choosing) {
            DatePicker("Date", selection: $library.day, in: ...Date(), displayedComponents: .date)
                .datePickerStyle(.graphical).tint(.pine).padding(.horizontal, 16)
                .presentationDetents([.medium]).presentationDragIndicator(.visible)
                .onChange(of: key) { _, _ in choosing = false }
        }
    }

    // Briefs saved by Mac versions before daily-brief.json.
    private var earlier: some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach(Array(library.markdown.components(separatedBy: "\n").enumerated()), id: \.offset) { _, line in
                if line.hasPrefix("#") {
                    Text(line.drop(while: { $0 == "#" || $0 == " " })).font(.headline).padding(.top, 8)
                } else if !line.isEmpty {
                    Text((try? AttributedString(markdown: line.replacingOccurrences(of: "- [", with: "["))) ?? AttributedString(line))
                }
            }
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
}

// Days run left to right and end today. A dot grows with what the day holds.
struct DayStrip: View {
    @Binding var day: Date
    let activity: [String: Int]
    @Namespace private var space
    @Environment(\.accessibilityReduceMotion) private var still

    private var days: [Date] {
        let calendar = Calendar.current, today = calendar.startOfDay(for: Date())
        let back = calendar.dateComponents([.day], from: calendar.startOfDay(for: day), to: today).day ?? 0
        return (0...max(Library.span, back + 7)).reversed().compactMap { calendar.date(byAdding: .day, value: -$0, to: today) }
    }

    var body: some View {
        let selected = Today.key(day)
        ScrollViewReader { strip in
            ScrollView(.horizontal) {
                LazyHStack(spacing: 4) {
                    ForEach(days, id: \.self) { date in
                        let key = Today.key(date)
                        Button {
                            withAnimation(still ? nil : .spring(response: 0.34, dampingFraction: 0.78)) { day = date }
                        } label: { cell(date, count: activity[key] ?? 0, selected: key == selected) }
                        .buttonStyle(Press())
                        .accessibilityLabel(date.formatted(.dateTime.weekday(.wide).month(.wide).day()))
                        .accessibilityValue(activity[key].map { $0 == 1 ? "1 item" : "\($0) items" } ?? "No items")
                        .accessibilityAddTraits(key == selected ? .isSelected : [])
                        .accessibilityIdentifier("day-" + key)
                        .id(key)
                    }
                }
                .padding(.horizontal, 8)
            }
            .scrollIndicators(.hidden)
            .defaultScrollAnchor(.trailing)
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("days")
            .onChange(of: selected) { _, key in withAnimation(still ? nil : .snappy) { strip.scrollTo(key, anchor: .center) } }
        }
        .frame(height: 76)
        .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
        .sensoryFeedback(.selection, trigger: selected)
    }

    private func cell(_ date: Date, count: Int, selected: Bool) -> some View {
        let today = Calendar.current.isDateInToday(date)
        let size: CGFloat = count == 0 ? 4 : count < 3 ? 5 : count < 6 ? 7 : 9
        return VStack(spacing: 2) {
            Text(date, format: .dateTime.weekday(.narrow)).font(.caption2.weight(.medium)).opacity(0.72)
            Text(date, format: .dateTime.day()).font(.body.weight(today || selected ? .semibold : .regular)).monospacedDigit()
            Circle().frame(width: size, height: size).opacity(count == 0 ? 0.16 : 1).frame(height: 10)
                .foregroundStyle(selected ? .white : count == 0 ? Color.ink : Color.pine)
        }
        .foregroundStyle(selected ? .white : today ? Color.pine : Color.ink)
        .frame(width: 44, height: 60)
        .background {
            if selected {
                RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color.action)
                    .matchedGeometryEffect(id: "selected", in: space)
            }
        }
        .contentShape(Rectangle())
    }
}

// Two to a row. An odd one out gets the full width, a photo first.
struct Bento: View {
    let items: [DailyBrief.Item]
    let library: Library
    @Environment(\.dynamicTypeSize) private var type

    private var rows: [[DailyBrief.Item]] {
        var rest = items.enumerated().sorted {
            (Medium($0.element).rawValue, $0.offset) < (Medium($1.element).rawValue, $1.offset)
        }.map(\.element)
        if type.isAccessibilitySize { return rest.map { [$0] } }
        var rows: [[DailyBrief.Item]] = []
        if rest.count % 2 == 1 { rows.append([rest.removeFirst()]) }
        for start in stride(from: 0, to: rest.count, by: 2) { rows.append(Array(rest[start..<start + 2])) }
        return rows
    }

    var body: some View {
        LazyVStack(spacing: 12) {
            ForEach(rows, id: \.first!.id) { row in
                HStack(spacing: 12) {
                    ForEach(row) { BriefCard(item: $0, wide: row.count == 1, library: library) }
                }
                .frame(height: type.isAccessibilitySize ? 320 : row.count == 1 ? 188 : 180)
            }
        }
    }
}

struct BriefCard: View {
    let item: DailyBrief.Item
    let wide: Bool
    let library: Library
    @State private var preview: Preview?

    private var medium: Medium { Medium(item) }
    private var type: String { (item.title as NSString).pathExtension.uppercased() }
    private var source: String {
        medium == .link ? URL(string: item.launchUrl)?.host?.replacingOccurrences(of: "www.", with: "") ?? item.platformLabel : item.platformLabel
    }
    private var symbol: String {
        switch medium {
        case .photo: "photo"
        case .video: "play.rectangle"
        case .document: "doc.text"
        case .link: "link"
        case .note: item.kind == "slack" ? "bubble" : "note.text"
        }
    }

    var body: some View {
        if let url = DidaRoute.destination(item.launchUrl) {
            Link(destination: url) {
                Group {
                    switch medium {
                    case .photo, .video: picture
                    case .document: paper
                    case .link: site
                    case .note: note
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .card().contentShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
            }
            .buttonStyle(Press())
            .accessibilityElement(children: .ignore)
            .accessibilityLabel([item.title, item.excerpt, source, pages].filter { !$0.isEmpty }.joined(separator: ", "))
            .accessibilityAddTraits(.isLink)
            .task(id: "\(item.id) \(library.linked) \(library.authorized)") {
                preview = Previews.shared.cached(item)
                let made = await Previews.shared.preview(of: item, drive: library.user.map { GoogleDrive(user: $0) })
                if let made { withAnimation(.easeOut(duration: 0.2)) { preview = made } }
            }
        }
    }

    private var pages: String { preview?.pages.map { $0 == 1 ? "1 page" : "\($0) pages" } ?? "" }

    private var picture: some View {
        filled(.fill)
            .overlay {
                if medium == .video {
                    Image(systemName: "play.fill").font(.title3).foregroundStyle(.white)
                        .frame(width: 48, height: 48).background(.ultraThinMaterial, in: Circle())
                }
            }
            .overlay(alignment: .bottomLeading) { badge(Text(item.title)).padding(12) }
    }

    // The first page, lying on the card and running off its edge.
    private var paper: some View {
        VStack(spacing: 0) {
            ZStack {
                Color.well
                if let image = preview?.image {
                    let width: CGFloat = wide ? 200 : 120
                    Color.clear.overlay(alignment: .top) {
                        Image(uiImage: image).resizable()
                            .frame(width: width, height: width * image.size.height / max(1, image.size.width))
                            .clipShape(RoundedRectangle(cornerRadius: 4, style: .continuous))
                            .shadow(color: .black.opacity(0.16), radius: 8, y: 4)
                            .padding(.top, 16)
                    }
                    .clipped()
                } else {
                    VStack(spacing: 8) {
                        Image(systemName: symbol).font(.title)
                        if !type.isEmpty { Text(type).font(.caption.weight(.semibold)) }
                    }
                    .foregroundStyle(Color.pine)
                }
            }
            .overlay(alignment: .topTrailing) { if !pages.isEmpty { badge(Text(pages)).padding(8) } }
            caption(1)
        }
    }

    private var site: some View {
        VStack(spacing: 0) {
            ZStack {
                Color.well
                if preview?.image != nil {
                    filled(.fill)
                } else if let icon = preview?.icon {
                    Image(uiImage: icon).resizable().scaledToFit().frame(width: 48, height: 48)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                } else {
                    Image(systemName: symbol).font(.title).foregroundStyle(Color.pine)
                }
            }
            .overlay(alignment: .topLeading) {
                badge(HStack(spacing: 4) {
                    if let icon = preview?.icon { Image(uiImage: icon).resizable().scaledToFit().frame(width: 12, height: 12) }
                    Text(source)
                })
                .padding(8)
            }
            caption(2, detail: false)
        }
    }

    private var note: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label(source, systemImage: symbol).font(.caption.weight(.medium)).foregroundStyle(Color.pine)
            Text(item.title).font(.headline).foregroundStyle(Color.ink).lineLimit(2)
            if !item.excerpt.isEmpty { Text(item.excerpt).font(.subheadline).foregroundStyle(.secondary).lineLimit(4) }
            Spacer(minLength: 0)
        }
        .multilineTextAlignment(.leading)
        .padding(16).frame(maxWidth: .infinity, alignment: .leading)
    }

    private func filled(_ mode: ContentMode) -> some View {
        Color.well
            .overlay {
                if let image = preview?.image {
                    Image(uiImage: image).resizable().aspectRatio(contentMode: mode).transition(.opacity)
                } else {
                    Image(systemName: symbol).font(.title).foregroundStyle(Color.pine)
                }
            }
            .clipped()
    }

    private func caption(_ lines: Int, detail: Bool = true) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(item.title).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink).lineLimit(lines)
            if detail || wide {
                Text(item.excerpt.isEmpty ? source : item.excerpt).font(.caption).foregroundStyle(.secondary).lineLimit(1)
            }
        }
        .multilineTextAlignment(.leading)
        .padding(.horizontal, 12).padding(.vertical, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func badge(_ label: some View) -> some View {
        label.font(.caption.weight(.semibold)).foregroundStyle(Color.ink).lineLimit(1)
            .padding(.horizontal, 8).padding(.vertical, 4)
            .background(.regularMaterial, in: Capsule())
    }
}

// A day with nothing in it offers the quickest way to put something there.
struct EmptyDay: View {
    let library: Library

    private var today: Bool { Calendar.current.isDateInToday(library.day) }

    var body: some View {
        VStack(spacing: 20) {
            VStack(spacing: 4) {
                Text(today ? "Nothing saved yet" : "Nothing saved this day").font(.headline).foregroundStyle(Color.ink)
                if today {
                    Text("Pick a photo here, or drop a file\non Dida on your Mac").font(.subheadline).foregroundStyle(.secondary)
                }
            }
            .multilineTextAlignment(.center)
            Button {
                if today { Router.shared.pending = .photos } else { library.day = Date() }
            } label: {
                Label(today ? "Pick today’s photos" : "Back to today", systemImage: today ? "photo.badge.plus" : "arrow.uturn.forward")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Color.pine)
                    .padding(.horizontal, 20).frame(minHeight: 44).contentShape(Capsule())
            }
            .buttonStyle(Press())
            .background(Color.well, in: Capsule())
        }
        .padding(.horizontal, 24).padding(.vertical, 32).frame(maxWidth: .infinity)
        .card()
    }
}
