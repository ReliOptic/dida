import Photos
import SwiftUI

struct LibraryScreen: View {
    enum Tab { case photos, brief }
    @Environment(\.scenePhase) private var phase
    @Environment(\.openURL) private var openURL
    @ObservedObject private var router = Router.shared
    @State private var library = Library()
    @State private var tab = Tab.photos

    var body: some View {
        TabView(selection: $tab) {
            PhotosScreen(library: library)
                .tabItem { Label("Photos", systemImage: "photo.on.rectangle.angled") }.tag(Tab.photos)
            BriefScreen(library: library)
                .tabItem { Label("Brief", systemImage: "newspaper") }.tag(Tab.brief)
        }
        .quietTabBar()
        .task {
            library.refresh()
            await library.restore()
            if tab == .brief { await library.showBrief() }
        }
        .onOpenURL { url in
            if url.scheme?.lowercased() == "dida" { router.open(url) } else { GoogleDrive.handle(url) }
        }
        .onChange(of: router.pending, initial: true) { _, _ in follow() }
        .onChange(of: library.busy) { _, _ in follow() }
        .onChange(of: phase) { _, current in if current == .active && !library.busy { library.refresh() } }
        .onChange(of: tab) { _, selected in
            guard !library.busy else { return }
            library.status = ""
            if selected == .brief { Task { await library.showBrief() } } else { library.refresh() }
        }
    }

    private func follow() {
        guard !library.busy, let route = router.pending else { return }
        router.pending = nil
        switch route {
        case .photos:
            tab = .photos
            library.refresh()
        case .today:
            library.day = Date()
            if tab == .brief { Task { await library.showBrief() } } else { tab = .brief }
        case .open(let target):
            openURL(target)
        }
    }
}

// Dida stands on the edge of whatever it is looking after.
struct Stage<Caption: View, Content: View>: View {
    let figure: Int
    let unit: String
    @ViewBuilder let caption: Caption
    @ViewBuilder let content: Content
    private let sheetTop: CGFloat = 332

    var body: some View {
        GeometryReader { screen in
            let inset = screen.safeAreaInsets.top
            ScrollView {
                ZStack(alignment: .top) {
                    content
                        .frame(maxWidth: .infinity, minHeight: screen.size.height + inset - sheetTop, alignment: .top)
                        .background(Color.paper, in: UnevenRoundedRectangle(topLeadingRadius: 32, topTrailingRadius: 32, style: .continuous))
                        .padding(.top, sheetTop)
                    HStack(alignment: .top, spacing: 0) {
                        VStack(alignment: .leading, spacing: 4) {
                            caption
                            HStack(alignment: .firstTextBaseline, spacing: 4) {
                                Text(figure, format: .number).font(.system(size: 72, weight: .medium)).tracking(-2)
                                    .contentTransition(.numericText())
                                Text(unit).font(.title2.weight(.medium))
                            }
                            .animation(.snappy, value: figure)
                            .accessibilityElement(children: .combine)
                        }
                        .foregroundStyle(Color.moss)
                        .padding(.top, 132)
                        Spacer(minLength: 0)
                    }
                    .padding(.leading, 24)
                    Image("Dida").resizable().scaledToFit().frame(height: 224)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        .padding(.trailing, 24).padding(.top, sheetTop - 218)
                        .allowsHitTesting(false).accessibilityHidden(true)
                }
            }
            .scrollIndicators(.hidden)
            .ignoresSafeArea(edges: .top)
        }
        .background {
            VStack(spacing: 0) { Color.sage; Color.paper }.ignoresSafeArea()
        }
    }
}

struct AccountMenu: View {
    let library: Library

    var body: some View {
        Menu {
            if let email = library.user?.profile?.email {
                Section(email) { Button("Sign out of Google", systemImage: "rectangle.portrait.and.arrow.right") { library.disconnect() } }
            } else {
                Button("Connect Google Drive", systemImage: "externaldrive.badge.icloud") { Task { await library.connect(readingBrief: false) } }
            }
            Button("Allow notifications", systemImage: "bell") { Task { await library.allowNotifications() } }
            Link(destination: URL(string: UIApplication.openSettingsURLString)!) { Label("Photo and notification settings", systemImage: "gear") }
        } label: {
            Image(systemName: "ellipsis").font(.body.weight(.semibold)).foregroundStyle(Color.moss)
                .frame(width: 44, height: 44).contentShape(Circle()).glass(in: Circle())
        }
        .accessibilityLabel("Menu")
        .padding(.trailing, 20).padding(.top, 4)
    }
}

// One action, floating over the content it applies to.
struct ActionBar: View {
    let library: Library
    let title: String?
    var enabled = true
    let run: () async -> Void

    var body: some View {
        VStack(spacing: 12) {
            if !library.status.isEmpty {
                Text(library.status).font(.footnote.weight(.medium)).multilineTextAlignment(.center)
                    .padding(.horizontal, 16).padding(.vertical, 12).glass(in: Capsule())
                    .transition(.opacity)
            }
            if let title {
                Button { Task { await run() } } label: {
                    Group {
                        if let progress = library.progress {
                            Text("\(progress.done) / \(progress.total)").contentTransition(.numericText())
                        } else {
                            Text(title)
                        }
                    }
                    .fontWeight(.semibold).monospacedDigit().foregroundStyle(.white)
                    .frame(maxWidth: .infinity, minHeight: 32)
                }
                .actionStyle()
                .disabled(!enabled)
                .allowsHitTesting(!library.busy)
            }
        }
        .padding(.horizontal, 20).padding(.bottom, 12)
        .animation(.easeOut(duration: 0.16), value: library.status)
        .animation(.easeOut(duration: 0.16), value: library.progress?.done)
    }
}

struct PhotosScreen: View {
    let library: Library

    var body: some View {
        Group { if library.authorized { review } else { welcome } }
            .overlay(alignment: .topTrailing) { AccountMenu(library: library) }
    }

    private var welcome: some View {
        VStack(spacing: 0) {
            Spacer(minLength: 72)
            Image("Dida").resizable().scaledToFit().frame(maxHeight: 440).accessibilityLabel("Dida holding an acorn")
                .padding(.bottom, -6).zIndex(1)
            VStack(spacing: 20) {
                VStack(spacing: 8) {
                    Text("Keep today’s best photos").font(.title2.weight(.semibold))
                    Text("Filed by date in your own Google Drive").font(.body).foregroundStyle(.secondary)
                }
                ActionBar(library: library, title: "Allow photo access") { await library.allowPhotos() }
            }
            .padding(.top, 32).frame(maxWidth: .infinity)
            .background {
                UnevenRoundedRectangle(topLeadingRadius: 32, topTrailingRadius: 32, style: .continuous)
                    .fill(Color.paper).ignoresSafeArea()
            }
        }
        .background(Color.sage.ignoresSafeArea())
    }

    private var review: some View {
        Stage(figure: library.chosen.count, unit: library.chosen.count == 1 ? "photo" : "photos") {
            Text(Date(), format: .dateTime.month().day().weekday(.wide)).font(.headline)
        } content: {
            if library.photos.isEmpty {
                Text("Photos you take today appear here").foregroundStyle(.secondary).padding(.top, 96)
            } else {
                VStack(spacing: 12) {
                    HStack {
                        Text("Today").font(.headline)
                        Spacer()
                        Button(library.chosen.isEmpty ? "Select all" : "Deselect all") {
                            withAnimation(.easeOut(duration: 0.16)) {
                                library.excluded = library.chosen.isEmpty ? [] : Set(library.photos.map(\.localIdentifier))
                            }
                        }
                        .font(.subheadline.weight(.medium)).frame(minHeight: 44)
                    }
                    .padding(.horizontal, 8)
                    grid
                }
                .padding(.horizontal, 16).padding(.top, 12).padding(.bottom, 24)
            }
        }
        .refreshable { library.refresh() }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if library.user == nil {
                ActionBar(library: library, title: "Connect Google Drive") { await library.connect(readingBrief: false) }
            } else {
                ActionBar(library: library, title: library.photos.isEmpty ? nil : library.chosen.count == 1 ? "Save 1 photo" : "Save \(library.chosen.count) photos",
                          enabled: !library.chosen.isEmpty) { await library.send() }
            }
        }
    }

    private var grid: some View {
        let columns = library.photos.count > 6 ? 3 : 2
        return LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: columns), spacing: 8) {
            ForEach(library.photos, id: \.localIdentifier) { asset in
                let id = asset.localIdentifier
                let included = !library.excluded.contains(id)
                Button {
                    withAnimation(.easeOut(duration: 0.16)) {
                        if !library.excluded.insert(id).inserted { library.excluded.remove(id) }
                    }
                } label: { Tile(asset: asset, included: included) }
                .buttonStyle(.plain)
                .allowsHitTesting(!library.busy)
                .accessibilityLabel("Photo \(asset.creationDate?.formatted(date: .omitted, time: .shortened) ?? "")")
                .accessibilityValue(included ? "Selected" : "Not selected")
            }
        }
        .sensoryFeedback(.selection, trigger: library.excluded)
    }
}

struct BriefScreen: View {
    @Bindable var library: Library

    var body: some View {
        Stage(figure: library.brief?.items.count ?? 0, unit: library.brief?.items.count == 1 ? "item" : "items") {
            DatePicker("Date", selection: $library.day, in: ...Date(), displayedComponents: .date)
                .labelsHidden().padding(.leading, -4)
                .onChange(of: library.day) { _, _ in Task { await library.showBrief() } }
        } content: {
            if let brief = library.brief {
                VStack(alignment: .leading, spacing: 8) {
                    Text(brief.summary).font(.headline).padding(.horizontal, 8).padding(.vertical, 12)
                    ForEach(brief.items) { BriefRow(item: $0) }
                }
                .padding(.horizontal, 16).padding(.top, 12).padding(.bottom, 24)
            } else if !library.markdown.isEmpty {
                earlier.padding(24)
            } else {
                Text("Nothing saved yet").foregroundStyle(.secondary).padding(.top, 96)
                    .opacity(library.busy ? 0 : 1)
            }
        }
        .refreshable { await library.showBrief() }
        .overlay(alignment: .topTrailing) { AccountMenu(library: library) }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            ActionBar(library: library, title: library.user == nil ? "Connect Google Drive" : nil) {
                await library.connect(readingBrief: true)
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

struct BriefRow: View {
    let item: DailyBrief.Item

    private var symbol: String {
        switch (item.title as NSString).pathExtension.lowercased() {
        case "jpg", "jpeg", "png", "heic", "gif", "webp": "photo"
        case "mov", "mp4": "play.rectangle"
        case "pdf", "doc", "docx", "txt", "pages", "hwp", "hwpx": "doc.text"
        default: ["obsidian", "notion"].contains(item.kind) ? "note.text" : item.kind == "slack" ? "bubble" :
            item.kind == "drive" ? "doc" : "link"
        }
    }

    var body: some View {
        if let url = DidaRoute.destination(item.launchUrl) {
            Link(destination: url) {
                HStack(spacing: 12) {
                    Image(systemName: symbol).font(.title3).foregroundStyle(Color.moss)
                        .frame(width: 48, height: 48)
                        .background(Color.sage, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    VStack(alignment: .leading, spacing: 2) {
                        Text(item.title).font(.body.weight(.medium)).foregroundStyle(.primary).lineLimit(2)
                        Text(item.excerpt.isEmpty ? item.platformLabel : item.excerpt)
                            .font(.subheadline).foregroundStyle(.secondary).lineLimit(2)
                    }
                    Spacer(minLength: 8)
                    Image(systemName: "arrow.up.right").font(.footnote.weight(.semibold)).foregroundStyle(.secondary)
                        .padding(.trailing, 4)
                }
                .multilineTextAlignment(.leading)
                .padding(12)
                .background(Color.tile, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityElement(children: .combine)
        }
    }
}
