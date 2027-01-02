import SwiftUI

// Everything kept, without having to know the day. Papers show their own first page.
struct ShelfScreen: View {
    enum Kind: String, CaseIterable, Identifiable {
        case all = "All", photos = "Photos", files = "Files", links = "Links"
        var id: Self { self }
        func holds(_ item: DailyBrief.Item) -> Bool {
            switch Medium(item) {
            case .photo, .video: self == .all || self == .photos
            case .document: self == .all || self == .files
            case .link, .note: self == .all || self == .links
            }
        }
    }
    struct Entry: Identifiable {
        let day: String
        let item: DailyBrief.Item
        var id: String { day + item.id }
    }
    struct Section: Identifiable {
        let id: String
        let entries: [Entry]
    }

    let library: Library
    @State private var kind = Kind.all
    @State private var words = ""
    @FocusState private var typing: Bool

    private var query: String { words.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var sections: [Section] {
        library.kept.compactMap { brief in
            let found = brief.items.filter { item in
                kind.holds(item) && (query.isEmpty || [item.title, item.excerpt, item.platformLabel].contains { $0.localizedCaseInsensitiveContains(query) })
            }
            return found.isEmpty ? nil : Section(id: brief.day, entries: found.map { Entry(day: brief.day, item: $0) })
        }
    }

    var body: some View {
        let sections = self.sections
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 12) {
                Text("Library").font(.title.weight(.semibold)).foregroundStyle(Color.ink)
                    .frame(height: 52).padding(.leading, 8).accessibilityAddTraits(.isHeader)
                search
                Picker("Type", selection: $kind) { ForEach(Kind.allCases) { Text($0.rawValue).tag($0) } }
                    .pickerStyle(.segmented)
                if kind == .all, query.isEmpty { papers(sections) }
                ForEach(sections) { section in
                    heading(Self.name(section.id))
                    if kind == .all { rows(section.entries) } else { Bento(items: section.entries.map(\.item), library: library) }
                }
                if sections.isEmpty {
                    if library.gathering { ProgressView().frame(maxWidth: .infinity, minHeight: 120) } else { nothing }
                }
                if library.more {
                    ProgressView().frame(maxWidth: .infinity, minHeight: 44)
                        .task {
                            // Keeps going while the end of the list is in view.
                            while library.more, !Task.isCancelled {
                                await library.gather(more: true)
                                try? await Task.sleep(for: .milliseconds(300))
                            }
                        }
                }
            }
            .padding(.horizontal, 16).padding(.bottom, 24)
        }
        .scrollIndicators(.hidden).scrollDismissesKeyboard(.immediately)
        .background { Ambient() }
        .accessibilityIdentifier("library")
        .task(id: library.activity) { await library.gather() }
        .refreshable {
            await library.sync(asked: true)
            await library.gather()
        }
        .overlay(alignment: .topTrailing) { if !typing { Corner(library: library) } }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if !library.linked || library.failed { DriveBanner(library: library, readingBrief: true) }
        }
    }

    private var search: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
            TextField("Search", text: $words).accessibilityLabel("Search").focused($typing).submitLabel(.search)
                .autocorrectionDisabled().textInputAutocapitalization(.never)
            if !words.isEmpty {
                Button { words = "" } label: {
                    Image(systemName: "xmark.circle.fill").foregroundStyle(.secondary)
                        .frame(width: 44, height: 44).contentShape(Rectangle())
                }
                .accessibilityLabel("Clear")
            }
        }
        .padding(.leading, 16).padding(.trailing, words.isEmpty ? 16 : 0).frame(height: 48)
        .glass(in: Capsule())
    }

    // The newest papers, side by side, as they look.
    @ViewBuilder private func papers(_ sections: [Section]) -> some View {
        let found = sections.flatMap(\.entries).filter { Medium($0.item) == .document }.prefix(8)
        if !found.isEmpty {
            heading("Documents")
            ScrollView(.horizontal) {
                HStack(spacing: 12) {
                    ForEach(found) { BriefCard(item: $0.item, wide: false, library: library).frame(width: 156, height: 200) }
                }
                .padding(.horizontal, 16)
            }
            .scrollIndicators(.hidden).scrollClipDisabled()
            .padding(.horizontal, -16)
            .accessibilityIdentifier("papers")
        }
    }

    private func heading(_ name: String) -> some View {
        Text(name).font(.subheadline.weight(.medium)).foregroundStyle(.secondary)
            .padding(.leading, 8).padding(.top, 12).accessibilityAddTraits(.isHeader)
    }

    private func rows(_ entries: [Entry]) -> some View {
        VStack(spacing: 0) {
            ForEach(entries) { entry in
                if entry.id != entries.first?.id { Divider().padding(.leading, 76) }
                ShelfRow(item: entry.item, library: library)
            }
        }
        .card(20)
    }

    private var nothing: some View {
        VStack(spacing: 16) {
            Text(query.isEmpty ? "Nothing here yet" : "No matches").font(.headline).foregroundStyle(Color.ink)
            if kind != .all || !query.isEmpty {
                Button {
                    words = ""
                    kind = .all
                } label: {
                    Text("Show everything").font(.subheadline.weight(.semibold)).foregroundStyle(Color.pine)
                        .padding(.horizontal, 20).frame(minHeight: 44).contentShape(Capsule())
                }
                .buttonStyle(Press()).background(Color.well, in: Capsule())
            }
        }
        .padding(.vertical, 32).frame(maxWidth: .infinity).card()
    }

    private static func name(_ key: String) -> String {
        let parts = key.split(separator: "-").compactMap { Int($0) }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        guard parts.count == 3, let date = calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])) else { return key }
        if calendar.isDateInToday(date) { return "Today" }
        if calendar.isDateInYesterday(date) { return "Yesterday" }
        return date.formatted(.dateTime.weekday(.wide).month(.abbreviated).day())
    }
}

struct ShelfRow: View {
    let item: DailyBrief.Item
    let library: Library
    @State private var preview: Preview?

    private var symbol: String {
        switch Medium(item) {
        case .photo: "photo"
        case .video: "play.rectangle"
        case .document: "doc.text"
        case .link: "link"
        case .note: "note.text"
        }
    }
    private var detail: String {
        if let pages = preview?.pages { return pages == 1 ? "1 page" : "\(pages) pages" }
        return item.excerpt.isEmpty ? item.platformLabel : item.excerpt
    }

    var body: some View {
        if let url = DidaRoute.destination(item.launchUrl) {
            Link(destination: url) {
                HStack(spacing: 12) {
                    Color.well.overlay {
                        if Medium(item) == .document, let page = preview?.image {
                            Image(uiImage: page).resizable().scaledToFit()
                                .clipShape(RoundedRectangle(cornerRadius: 2, style: .continuous))
                                .shadow(color: .black.opacity(0.16), radius: 2, y: 1).padding(5)
                        } else if let image = preview?.image ?? preview?.icon {
                            Image(uiImage: image).resizable().scaledToFill()
                        } else {
                            Image(systemName: symbol).foregroundStyle(Color.pine)
                        }
                    }
                    .frame(width: 48, height: 48).clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    VStack(alignment: .leading, spacing: 0) {
                        Text(item.title).font(.body.weight(.medium)).foregroundStyle(Color.ink)
                        Text(detail).font(.footnote).foregroundStyle(.secondary)
                    }
                    .lineLimit(1)
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, 16).padding(.vertical, 8).contentShape(Rectangle())
            }
            .buttonStyle(Press())
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(item.title + ", " + detail).accessibilityAddTraits(.isLink)
            .task(id: "\(item.id) \(library.linked) \(library.authorized)") {
                preview = Previews.shared.cached(item)
                if let made = await Previews.shared.preview(of: item, drive: library.user.map { GoogleDrive(user: $0) }) { preview = made }
            }
        }
    }
}
