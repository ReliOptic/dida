import SwiftUI
import WebKit

struct BriefScreen: View {
    @Bindable var library: Library
    @State private var open = false
    @Environment(\.accessibilityReduceMotion) private var still

    private var key: String { Today.key(library.day) }
    private var title: String {
        if Calendar.current.isDateInToday(library.day) { return "Today" }
        if Calendar.current.isDateInYesterday(library.day) { return "Yesterday" }
        if Calendar.current.isDateInTomorrow(library.day) { return "Tomorrow" }
        return library.day.formatted(.dateTime.weekday(.abbreviated))
    }

    var body: some View {
        Stage(figure: library.brief?.items.count ?? 0, unit: library.brief?.items.count == 1 ? "item" : "items") {
            Button { withAnimation(still ? nil : Feel.settle) { open.toggle() } } label: {
                HStack(spacing: 6) {
                    Text(title).fontWeight(.semibold)
                    Text(library.day, format: .dateTime.month(.abbreviated).day()).fontWeight(.medium).monospacedDigit().opacity(0.72)
                    Image(systemName: "chevron.down").font(.footnote.weight(.semibold)).opacity(0.6)
                        .rotationEffect(.degrees(open ? 180 : 0))
                }
                .font(.headline).lineLimit(1).fixedSize()
                .frame(minHeight: 44).contentShape(Rectangle())
            }
            .buttonStyle(.plain).padding(.bottom, -12)
            .accessibilityIdentifier("day")
            .accessibilityHint(open ? "Closes the month" : "Opens the month")
        } ledge: {
            DayPicker(library: library, open: $open)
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
        .overlay(alignment: .topTrailing) { Corner(library: library) }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if library.linked, !library.failed, let brief = library.brief, !brief.items.isEmpty {
                Exits(library: library, brief: brief)
            } else {
                DriveBanner(library: library, readingBrief: true)
            }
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

// Days on the ledge. They unfold into their month right where they are.
struct DayPicker: View {
    @Bindable var library: Library
    @Binding var open: Bool

    var body: some View {
        Group {
            if open {
                MonthGrid(library: library, open: $open).transition(.opacity)
            } else {
                DayStrip(day: $library.day, activity: library.activity).transition(.opacity)
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
        .sensoryFeedback(.selection, trigger: Today.key(library.day))
    }
}

// Days ahead can be reached, and each step away is a little fainter.
private func daysAhead(_ date: Date) -> Int {
    let calendar = Calendar.current
    return calendar.dateComponents([.day], from: calendar.startOfDay(for: Date()), to: calendar.startOfDay(for: date)).day ?? 0
}

// A dot grows with what the day holds. A day still to come has none.
private struct DayCell: View {
    let date: Date
    let count: Int
    let selected: Bool
    var weekday = false

    var body: some View {
        let today = Calendar.current.isDateInToday(date)
        let ahead = daysAhead(date)
        let size: CGFloat = count == 0 ? 4 : count < 3 ? 5 : count < 6 ? 7 : 9
        VStack(spacing: weekday ? 2 : 0) {
            if weekday { Text(date, format: .dateTime.weekday(.narrow)).font(.caption2.weight(.medium)).opacity(0.72) }
            Text(date, format: .dateTime.day()).font(.body.weight(today || selected ? .semibold : .regular)).monospacedDigit()
            Circle().frame(width: size, height: size).opacity(count > 0 ? 1 : ahead > 0 ? 0 : 0.16).frame(height: 10)
                .foregroundStyle(selected ? .white : count == 0 ? Color.ink : Color.pine)
        }
        .foregroundStyle(selected ? .white : today ? Color.pine : Color.ink)
        .opacity(selected || ahead <= 0 ? 1 : max(0.55, 0.73 - Double(ahead) * 0.01))
        .frame(width: 44, height: weekday ? 60 : 44)
        .background {
            if selected { RoundedRectangle(cornerRadius: weekday ? 20 : 16, style: .continuous).fill(Color.action) }
        }
        .contentShape(Rectangle())
    }
}

private extension View {
    func named(_ date: Date, count: Int, selected: Bool) -> some View {
        accessibilityLabel(date.formatted(.dateTime.weekday(.wide).month(.wide).day()))
            .accessibilityValue(count == 0 ? "No items" : count == 1 ? "1 item" : "\(count) items")
            .accessibilityAddTraits(selected ? .isSelected : [])
            .accessibilityIdentifier("day-" + Today.key(date))
    }
}

private func monthName(_ date: Date, short: Bool = false) -> String {
    let now = Calendar.current.isDate(date, equalTo: Date(), toGranularity: .year)
    let style: Date.FormatStyle = .dateTime.month(short ? .abbreviated : .wide)
    return date.formatted(now ? style : style.year())
}

// Days run left to right, past today into the weeks ahead. Each month's name holds on to the
// leading edge while its days go by, and the next one pushes it away.
struct DayStrip: View {
    @Binding var day: Date
    let activity: [String: Int]
    @Environment(\.accessibilityReduceMotion) private var still

    private var months: [[Date]] {
        let calendar = Calendar.current, today = calendar.startOfDay(for: Date())
        let back = calendar.dateComponents([.day], from: calendar.startOfDay(for: day), to: today).day ?? 0
        // A day far away brings only the weeks around it.
        let range = abs(back) > 150 ? (back - 45)...(back + 45) : min(-45, back - 7)...max(Library.span, back + 7)
        let days = range.reversed().compactMap { calendar.date(byAdding: .day, value: -$0, to: today) }
        return Dictionary(grouping: days) { calendar.dateInterval(of: .month, for: $0)!.start }
            .sorted { $0.key < $1.key }.map(\.value)
    }

    var body: some View {
        let selected = Today.key(day)
        ScrollViewReader { strip in
            ScrollView(.horizontal) {
                HStack(spacing: 4) {
                    ForEach(months, id: \.first!) { days in
                        VStack(alignment: .leading, spacing: 0) {
                            name(of: days)
                            HStack(spacing: 4) {
                                ForEach(days, id: \.self) { date in
                                    let key = Today.key(date), count = activity[key] ?? 0
                                    Button {
                                        withAnimation(still ? nil : Feel.settle) { day = date }
                                    } label: { DayCell(date: date, count: count, selected: key == selected, weekday: true) }
                                    .buttonStyle(Press())
                                    .named(date, count: count, selected: key == selected)
                                    .id(key)
                                }
                            }
                        }
                    }
                }
                .padding(.horizontal, 8)
            }
            .scrollIndicators(.hidden)
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("days")
            .onAppear { strip.scrollTo(selected, anchor: .center) }
            .onChange(of: selected) { _, key in withAnimation(still ? nil : .snappy) { strip.scrollTo(key, anchor: .center) } }
        }
        .frame(height: 100)
    }

    private func name(of days: [Date]) -> some View {
        let width = CGFloat(days.count) * 48 - 4
        return Text(Calendar.current.isDate(days[0], equalTo: Date(), toGranularity: .year)
                    ? monthName(days[0], short: days.count < 3) : days[0].formatted(.dateTime.month(.abbreviated).year()))
            .font(.footnote.weight(.semibold)).foregroundStyle(Color.ink).fixedSize()
            .padding(.horizontal, 10).frame(height: 24)
            .visualEffect { label, place in
                let passed = -place.frame(in: .scrollView(axis: .horizontal)).minX
                return label.offset(x: min(max(0, passed), max(0, width - place.size.width)))
            }
            .frame(width: width, alignment: .leading)
            .accessibilityAddTraits(.isHeader)
    }
}

struct MonthGrid: View {
    let library: Library
    @Binding var open: Bool
    @State private var month: Date
    @State private var later = false
    @Environment(\.accessibilityReduceMotion) private var still

    init(library: Library, open: Binding<Bool>) {
        self.library = library
        _open = open
        _month = State(initialValue: Calendar.current.dateInterval(of: .month, for: library.day)!.start)
    }

    private var calendar: Calendar { .current }
    private var weekdays: [String] {
        let all = calendar.veryShortStandaloneWeekdaySymbols, first = calendar.firstWeekday - 1
        return Array(all[first...] + all[..<first])
    }
    private var days: [Date?] {
        let before = (calendar.component(.weekday, from: month) - calendar.firstWeekday + 7) % 7
        let count = calendar.range(of: .day, in: .month, for: month)!.count
        return Array(repeating: nil, count: before) + (0..<count).map { calendar.date(byAdding: .day, value: $0, to: month) }
    }
    private var current: Bool { calendar.isDate(month, equalTo: Date(), toGranularity: .month) }

    // A year ahead is as far as a plan is worth looking for.
    private var last: Bool { month >= calendar.dateInterval(of: .month, for: calendar.date(byAdding: .year, value: 1, to: Date())!)!.start }

    private func move(_ by: Int) {
        guard by < 0 || !last, let next = calendar.date(byAdding: .month, value: by, to: month) else { return }
        later = by > 0
        withAnimation(still ? nil : Feel.settle) { month = next }
    }
    private func choose(_ date: Date) {
        withAnimation(still ? nil : Feel.settle) {
            library.day = date
            open = false
        }
    }

    var body: some View {
        let chosen = Today.key(library.day), columns = Array(repeating: GridItem(.flexible(), spacing: 0), count: 7)
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                Text(monthName(month)).font(.headline).foregroundStyle(Color.ink).contentTransition(.opacity)
                    .accessibilityIdentifier("month").accessibilityAddTraits(.isHeader)
                Spacer()
                if !calendar.isDateInToday(library.day) || !current {
                    Button("Today") { choose(Date()) }.font(.subheadline.weight(.semibold)).tint(.pine)
                        .frame(minWidth: 44, minHeight: 44)
                }
                Button { move(-1) } label: { Image(systemName: "chevron.left").frame(width: 44, height: 44).contentShape(Rectangle()) }
                    .accessibilityLabel("Previous month")
                Button { move(1) } label: { Image(systemName: "chevron.right").frame(width: 44, height: 44).contentShape(Rectangle()) }
                    .accessibilityLabel("Next month").disabled(last).opacity(last ? 0.3 : 1)
            }
            .font(.body.weight(.semibold)).foregroundStyle(Color.ink)
            .padding(.leading, 16).padding(.trailing, 4)
            VStack(spacing: 0) {
                LazyVGrid(columns: columns, spacing: 0) {
                    ForEach(Array(weekdays.enumerated()), id: \.offset) { _, name in
                        Text(name).font(.caption2.weight(.medium)).foregroundStyle(.secondary).frame(height: 20)
                    }
                }
                .accessibilityHidden(true)
                LazyVGrid(columns: columns, spacing: 2) {
                    ForEach(Array(days.enumerated()), id: \.offset) { _, date in
                        if let date {
                            let key = Today.key(date), count = library.activity[key] ?? 0
                            Button { choose(date) } label: { DayCell(date: date, count: count, selected: key == chosen) }
                                .buttonStyle(Press()).named(date, count: count, selected: key == chosen)
                        } else {
                            Color.clear.frame(height: 44)
                        }
                    }
                }
                .id(month)
                .transition(still ? .opacity : .asymmetric(
                    insertion: .offset(x: later ? 48 : -48).combined(with: .opacity), removal: .opacity))
            }
            .padding(.horizontal, 8).padding(.bottom, 12)
        }
        .contentShape(Rectangle())
        .simultaneousGesture(DragGesture(minimumDistance: 24).onEnded { drag in
            let x = drag.translation.width
            if abs(x) > 56, abs(x) > abs(drag.translation.height) * 1.5 { move(x < 0 ? 1 : -1) }
        })
        .task(id: month) { if month <= Date() { await library.countDays(from: month) } }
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
    private var later: Bool { daysAhead(library.day) > 0 }

    var body: some View {
        VStack(spacing: 20) {
            VStack(spacing: 4) {
                Text(today ? "Nothing saved yet" : later ? "Nothing here yet" : "Nothing saved this day").font(.headline).foregroundStyle(Color.ink)
                if today {
                    Text("Pick a photo here, or drop a file\non Dida on your Mac").font(.subheadline).foregroundStyle(.secondary)
                }
            }
            .multilineTextAlignment(.center)
            Button {
                if today { Router.shared.pending = .photos } else { library.day = Date() }
            } label: {
                Label(today ? "Pick today’s photos" : "Back to today", systemImage: today ? "photo.badge.plus" : later ? "arrow.uturn.backward" : "arrow.uturn.forward")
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

// Where a brief goes once it is made: read it here, play it in Tiffin, or hand it to an AI.
// Never more than three buttons. Whatever else a day needs goes in a drawer.
struct Exits: View {
    let library: Library
    let brief: DailyBrief
    @State private var reading = false

    var body: some View {
        VStack(spacing: 12) {
            StatusPill(text: library.status)
            HStack(spacing: 8) {
                Button { reading = true } label: {
                    Label("Read", systemImage: "book").foregroundStyle(.white)
                        .frame(maxWidth: .infinity, minHeight: 48)
                        .background(Color.action, in: Capsule()).contentShape(Capsule())
                }
                .buttonStyle(Press())
                Away(brief: brief, folder: library.place?.folder)
            }
            .font(.subheadline.weight(.semibold)).lineLimit(1)
        }
        .padding(.horizontal, 16).padding(.bottom, 8)
        .animation(.easeOut(duration: 0.16), value: library.status)
        .sheet(isPresented: $reading) { Reader(library: library, brief: brief, open: $reading) }
    }
}

// The share sheet shows what leaves, and offers every assistant on this iPhone.
struct Away: View {
    let brief: DailyBrief
    let folder: String?
    var wide = false
    @State private var playing = false

    var body: some View {
        let works = brief.works
        if !works.isEmpty {
            Button { playing = true } label: {
                Label("Tiffin", systemImage: "play.fill").exit(wide)
            }
            .buttonStyle(Press()).accessibilityIdentifier("tiffin")
            .sheet(isPresented: $playing) { TiffinDrawer(works: works, open: $playing) }
        } else if brief.day == DailyBrief.key(Date()) {
            Link(destination: URL(string: "https://app.tiffin.club")!) {
                HStack(spacing: 6) {
                    Text("Tiffin")
                    Image(systemName: "arrow.up.right").font(.footnote.weight(.semibold))
                }
                .exit(wide)
            }
            .buttonStyle(Press()).accessibilityIdentifier("tiffin")
        }
        ShareLink(item: brief.handoff(folder: folder), subject: Text("Dida brief")) {
            Label("Your AI", systemImage: "bubble").exit(wide)
        }
        .buttonStyle(Press())
    }
}

private extension View {
    func exit(_ wide: Bool) -> some View {
        foregroundStyle(Color.ink).padding(.horizontal, 16)
            .frame(maxWidth: wide ? .infinity : nil, minHeight: 48)
            .contentShape(Capsule()).glass(in: Capsule())
    }
}

extension DailyBrief {
    var title: String { Self.noon(day)?.formatted(.dateTime.weekday(.wide).month(.wide).day()) ?? day }

    private static func noon(_ day: String) -> Date? {
        let parts = day.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return Calendar(identifier: .gregorian).date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: 12))
    }

    struct Work: Identifiable, Hashable { let id, title: String; let url: URL }

    // The day's Tiffin links, in the order they were saved.
    var works: [Work] {
        let found = items.compactMap { item in
            DidaRoute.destination(item.launchUrl).flatMap { Tiffin.plays($0) ? Work(id: item.id, title: item.title, url: $0) : nil }
        }
        #if DEBUG
        if Sample.connected, found.isEmpty { return [Work(id: "sample", title: "Tiffin", url: URL(string: "https://tiffin.club")!)] }
        #endif
        return found
    }

    func handoff(folder: String?) -> String {
        let rows = items.map { item in
            (["- " + item.title, item.excerpt].filter { !$0.isEmpty }.joined(separator: ": "))
                + (item.launchUrl.hasPrefix("https://") ? "\n  " + item.launchUrl : "")
        }
        let place = folder.map { "https://drive.google.com/drive/folders/" + $0 }
            ?? "my Google Drive, Dida/" + day.replacingOccurrences(of: "-", with: "/")
        return "Here is my Dida brief for \(title). Tell me what matters most, then what to prepare.\n\n"
            + rows.joined(separator: "\n") + "\n\nFiles: " + place
    }
}

// The whole day in one pass, top to bottom. Nothing has to be opened to know what it says.
struct Reader: View {
    let library: Library
    let brief: DailyBrief
    @Binding var open: Bool

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 32) {
                    VStack(alignment: .leading, spacing: 8) {
                        Text(brief.title).font(.title.weight(.semibold)).foregroundStyle(Color.ink).accessibilityAddTraits(.isHeader)
                        if !brief.summary.isEmpty { Text(brief.summary).font(.body).foregroundStyle(.secondary) }
                    }
                    ForEach(brief.items) { item in
                        VStack(alignment: .leading, spacing: 12) {
                            BriefCard(item: item, wide: true, library: library).frame(height: 200)
                            if item.excerpt.count > 60, Medium(item) != .note {
                                Text(item.excerpt).font(.body).foregroundStyle(Color.ink).padding(.horizontal, 4)
                            }
                        }
                    }
                    HStack(spacing: 8) { Away(brief: brief, folder: library.place?.folder, wide: true) }
                        .font(.subheadline.weight(.semibold)).lineLimit(1)
                }
                .padding(.horizontal, 16).padding(.vertical, 8)
            }
            .background(Color.ground)
            .accessibilityIdentifier("reader")
            .navigationTitle("Brief").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { open = false }.tint(.pine) }
            }
            .safeAreaInset(edge: .bottom, spacing: 0) { DriveBanner(library: library, readingBrief: true) }
        }
    }
}

enum Tiffin {
    static let floor = Color(red: 17 / 255, green: 17 / 255, blue: 18 / 255)
    static func plays(_ url: URL) -> Bool {
        guard url.scheme == "https", let host = url.host?.lowercased() else { return false }
        return host == "tiffin.club" || host.hasSuffix(".tiffin.club")
    }
}

// A dark floor, the work to its edges, playing as it opens. Pull the top down to go back to the brief.
struct TiffinDrawer: View {
    let works: [DailyBrief.Work]
    @Binding var open: Bool
    @State private var chosen: DailyBrief.Work
    @State private var failed = false
    @State private var turn = 0

    init(works: [DailyBrief.Work], open: Binding<Bool>) {
        self.works = works
        _open = open
        _chosen = State(initialValue: works[0])
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                if works.count > 1 {
                    Menu {
                        Picker("Play", selection: $chosen) { ForEach(works) { Text($0.title).tag($0) } }
                    } label: {
                        HStack(spacing: 6) { Text(chosen.title).lineLimit(1); Image(systemName: "chevron.down").font(.footnote) }
                            .frame(minHeight: 44)
                    }
                } else {
                    Text(chosen.title).lineLimit(1)
                }
                Spacer(minLength: 8)
                Link(destination: chosen.url) { Image(systemName: "arrow.up.right").frame(width: 44, height: 44) }
                    .accessibilityLabel("Open in Tiffin")
                Button { open = false } label: { Image(systemName: "xmark").frame(width: 44, height: 44).contentShape(Rectangle()) }
                    .accessibilityLabel("Close")
            }
            .font(.headline).foregroundStyle(.white)
            .padding(.leading, 20).padding(.trailing, 8).padding(.top, 16).padding(.bottom, 4)
            ZStack {
                Tiffin.floor
                WorkView(url: chosen.url, failed: $failed).id(chosen.id + String(turn)).opacity(failed ? 0 : 1)
                if failed {
                    VStack(spacing: 12) {
                        Text("This didn’t load").font(.headline)
                        Button("Try again") { failed = false; turn += 1 }.frame(minHeight: 44)
                    }
                    .foregroundStyle(.white)
                }
            }
            .clipShape(UnevenRoundedRectangle(topLeadingRadius: 28, topTrailingRadius: 28, style: .continuous))
            .ignoresSafeArea(edges: .bottom)
        }
        .background(Tiffin.floor.ignoresSafeArea())
        .environment(\.colorScheme, .dark)
        .onChange(of: chosen) { _, _ in failed = false }
        .presentationDetents([.large]).presentationDragIndicator(.visible)
        .presentationCornerRadius(32).presentationContentInteraction(.scrolls)
        .accessibilityIdentifier("tiffin-drawer")
    }
}

// Only Tiffin plays here. Any other address leaves through the system.
struct WorkView: UIViewRepresentable {
    let url: URL
    @Binding var failed: Bool

    func makeCoordinator() -> Coordinator { Coordinator(failed: $failed) }

    func makeUIView(context: Context) -> WKWebView {
        let setup = WKWebViewConfiguration()
        setup.allowsInlineMediaPlayback = true
        setup.mediaTypesRequiringUserActionForPlayback = []
        let view = WKWebView(frame: .zero, configuration: setup)
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        view.isOpaque = false
        view.backgroundColor = UIColor(Tiffin.floor)
        view.scrollView.backgroundColor = UIColor(Tiffin.floor)
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.load(URLRequest(url: url))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    static func dismantleUIView(_ view: WKWebView, coordinator: Coordinator) {
        view.stopLoading()
        view.pauseAllMediaPlayback(completionHandler: nil)
        view.loadHTMLString("", baseURL: nil)
    }

    @MainActor final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        private let failed: Binding<Bool>
        init(failed: Binding<Bool>) { self.failed = failed }

        private func leave(_ url: URL?) {
            guard let url, DidaRoute.destination(url.absoluteString) != nil else { return }
            UIApplication.shared.open(url)
        }

        func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
            guard action.targetFrame?.isMainFrame == true, let url = action.request.url,
                  url.absoluteString != "about:blank", !Tiffin.plays(url) else { return decisionHandler(.allow) }
            if action.navigationType == .linkActivated { leave(url) }
            decisionHandler(.cancel)
        }

        func webView(_ view: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            leave(action.request.url)
            return nil
        }

        private func stop(_ error: Error) {
            if (error as NSError).code != NSURLErrorCancelled { failed.wrappedValue = true }
        }
        func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { stop(error) }
        func webView(_ view: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { stop(error) }
    }
}
