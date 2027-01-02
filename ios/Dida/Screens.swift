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
            await library.showBrief()
            await library.countDays()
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

// Dida stands on the bar that steers whatever is below.
struct Stage<Title: View, Ledge: View, Content: View>: View {
    let figure: Int
    let unit: String
    @ViewBuilder let title: Title
    @ViewBuilder let ledge: Ledge
    @ViewBuilder let content: Content

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                ZStack(alignment: .bottom) {
                    VStack(alignment: .leading, spacing: 0) {
                        title
                        HStack(alignment: .firstTextBaseline, spacing: 4) {
                            Text(figure, format: .number).font(.system(size: 72, weight: .medium)).tracking(-2)
                                .contentTransition(.numericText())
                            Text(unit).font(.title2.weight(.medium))
                        }
                        .animation(.snappy, value: figure)
                        .accessibilityElement(children: .combine)
                    }
                    .foregroundStyle(Color.ink)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.leading, 8).padding(.bottom, 12)
                    Squirrel(height: 168, arrivals: figure)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        .padding(.trailing, 48).padding(.bottom, -4)
                }
                .frame(height: 184, alignment: .bottom).zIndex(1)
                ledge.glass(in: RoundedRectangle(cornerRadius: 28, style: .continuous), interactive: false)
                content.padding(.top, 12)
            }
            .padding(.horizontal, 16).padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .background { Ambient() }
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
            Image(systemName: "ellipsis").font(.body.weight(.semibold)).foregroundStyle(Color.ink)
                .frame(width: 44, height: 44).contentShape(Circle()).glass(in: Circle())
        }
        .accessibilityLabel("Menu")
        .padding(.trailing, 20).padding(.top, 4)
    }
}

struct StatusPill: View {
    let text: String

    var body: some View {
        if !text.isEmpty {
            Text(text).font(.footnote.weight(.medium)).multilineTextAlignment(.center)
                .padding(.horizontal, 16).padding(.vertical, 12).glass(in: Capsule(), interactive: false)
                .transition(.opacity)
        }
    }
}

// One action, floating over the content it applies to.
struct ActionBar: View {
    let library: Library
    let title: String
    var enabled = true
    let run: () async -> Void

    var body: some View {
        VStack(spacing: 12) {
            StatusPill(text: library.status)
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
        .padding(.horizontal, 20).padding(.bottom, 12)
        .animation(.easeOut(duration: 0.16), value: library.status)
        .animation(.easeOut(duration: 0.16), value: library.progress?.done)
    }
}

// Slim glass that says only what the connection needs right now.
struct DriveBanner: View {
    let library: Library
    var readingBrief = false

    private var path: String { "Dida/" + Today.key(library.day).replacingOccurrences(of: "-", with: "/") }
    private var detail: String {
        if library.loading { return "Syncing" }
        guard let place = library.place else { return "Nothing synced for this day" }
        guard place.shared else { return "Synced" }
        let time = library.brief.flatMap { DailyBrief.date($0.updatedAt) }?.formatted(date: .omitted, time: .shortened)
        return [time.map { "Updated \($0)" }, "Ready for your agents"].compactMap { $0 }.joined(separator: " · ")
    }

    var body: some View {
        VStack(spacing: 12) {
            StatusPill(text: library.status)
            if !library.linked {
                Button { Task { await library.connect(readingBrief: readingBrief) } } label: {
                    row("externaldrive.badge.icloud", "Connect Google Drive", "Make a folder your agents can read", more: "chevron.right")
                }
                .buttonStyle(Press()).allowsHitTesting(!library.busy)
                .accessibilityLabel("Connect Google Drive")
                .accessibilityHint("Makes a folder your agents can read")
            } else if let folder = library.place?.folder, let url = URL(string: "https://drive.google.com/drive/folders/" + folder) {
                Link(destination: url) { row("checkmark.icloud", path, detail, more: "arrow.up.right") }.buttonStyle(Press())
            } else {
                row(library.place == nil ? "icloud" : "checkmark.icloud", path, detail, more: nil)
                    .accessibilityElement(children: .combine)
            }
        }
        .padding(.horizontal, 16).padding(.bottom, 8)
        .animation(.easeOut(duration: 0.16), value: library.status)
        .animation(.easeOut(duration: 0.16), value: detail)
    }

    private func row(_ symbol: String, _ title: String, _ detail: String, more: String?) -> some View {
        HStack(spacing: 12) {
            Image(systemName: symbol).font(.title3).foregroundStyle(Color.pine).frame(width: 28)
                .symbolEffect(.pulse, isActive: library.loading)
            VStack(alignment: .leading, spacing: 0) {
                Text(title).font(.subheadline.weight(.semibold)).monospacedDigit().foregroundStyle(Color.ink)
                HStack(spacing: 4) {
                    if library.linked, library.place?.shared == true, !library.loading {
                        Circle().fill(.green).frame(width: 6, height: 6)
                    }
                    Text(detail).font(.caption).foregroundStyle(.secondary)
                }
            }
            .lineLimit(1)
            Spacer(minLength: 8)
            if let more { Image(systemName: more).font(.footnote.weight(.semibold)).foregroundStyle(.secondary) }
        }
        .padding(.horizontal, 16).frame(minHeight: 52)
        .contentShape(Capsule()).glass(in: Capsule())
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
            Spacer(minLength: 56)
            Squirrel(height: 400).zIndex(1).padding(.bottom, -4)
            VStack(spacing: 8) {
                Text("Keep today’s best photos").font(.title2.weight(.semibold)).foregroundStyle(Color.ink)
                Text("Filed by date in your own Google Drive").font(.body).foregroundStyle(.secondary)
            }
            .padding(.vertical, 24).frame(maxWidth: .infinity)
            .glass(in: RoundedRectangle(cornerRadius: 28, style: .continuous), interactive: false)
            .padding(.horizontal, 16).padding(.bottom, 20)
            ActionBar(library: library, title: "Allow photo access") { await library.allowPhotos() }
        }
        .background { Ambient() }
    }

    private var review: some View {
        Stage(figure: library.chosen.count, unit: library.chosen.count == 1 ? "photo" : "photos") {
            Text("Today").font(.title3.weight(.semibold))
        } ledge: {
            HStack {
                Text(Date(), format: .dateTime.weekday(.wide).month().day()).font(.subheadline.weight(.medium)).foregroundStyle(Color.ink)
                Spacer()
                if !library.photos.isEmpty {
                    Button(library.chosen.isEmpty ? "Select all" : "Deselect all") {
                        withAnimation(.easeOut(duration: 0.16)) {
                            library.excluded = library.chosen.isEmpty ? [] : Set(library.photos.map(\.localIdentifier))
                        }
                    }
                    .font(.subheadline.weight(.semibold)).tint(.pine).frame(minHeight: 44)
                }
            }
            .padding(.horizontal, 20).frame(minHeight: 56)
        } content: {
            if library.photos.isEmpty {
                Text("Photos you take today appear here").foregroundStyle(.secondary).padding(.top, 72)
            } else {
                grid
            }
        }
        .refreshable { library.refresh() }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if !library.linked {
                DriveBanner(library: library)
            } else if !library.photos.isEmpty {
                ActionBar(library: library, title: library.chosen.count == 1 ? "Save 1 photo" : "Save \(library.chosen.count) photos",
                          enabled: !library.chosen.isEmpty) { await library.send() }
            } else {
                StatusPill(text: library.status).padding(.bottom, 12)
            }
        }
    }

    private var grid: some View {
        let count = library.photos.count, columns = count == 1 ? 1 : count > 6 ? 3 : 2
        return LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12), count: columns), spacing: 12) {
            ForEach(library.photos, id: \.localIdentifier) { asset in
                let id = asset.localIdentifier
                let included = !library.excluded.contains(id)
                Button {
                    withAnimation(.easeOut(duration: 0.16)) {
                        if !library.excluded.insert(id).inserted { library.excluded.remove(id) }
                    }
                } label: { Tile(asset: asset, included: included, shape: columns == 2 ? 0.75 : 1) }
                .buttonStyle(Press())
                .allowsHitTesting(!library.busy)
                .accessibilityLabel("Photo \(asset.creationDate?.formatted(date: .omitted, time: .shortened) ?? "")")
                .accessibilityValue(included ? "Selected" : "Not selected")
            }
        }
        .sensoryFeedback(.selection, trigger: library.excluded)
    }
}
