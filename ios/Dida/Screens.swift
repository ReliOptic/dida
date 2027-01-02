import Photos
import SwiftUI

struct LibraryScreen: View {
    enum Tab { case photos, brief, library }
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
            ShelfScreen(library: library)
                .tabItem { Label("Library", systemImage: "folder") }.tag(Tab.library)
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
        // In step for as long as Dida is open, and again when it comes back.
        .task(id: phase) {
            while phase == .active, !Task.isCancelled {
                await library.sync()
                try? await Task.sleep(for: .seconds(45))
            }
        }
        .onChange(of: tab) { _, selected in
            guard !library.busy else { return }
            library.status = ""
            if selected == .brief { Task { await library.showBrief() } } else if selected == .photos { library.refresh() }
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
                            Text(figure, format: .number).font(.system(size: 52, weight: .medium)).tracking(-1.5)
                                .contentTransition(.numericText())
                            Text(unit).font(.title3.weight(.medium))
                        }
                        .animation(.snappy, value: figure)
                        .accessibilityElement(children: .combine)
                    }
                    .foregroundStyle(Color.ink)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.leading, 8).padding(.bottom, 8)
                    // Between the day and the corner buttons, clear of both.
                    Squirrel(height: 120, arrivals: figure).offset(x: 32).padding(.bottom, -4)
                }
                .dynamicTypeSize(...DynamicTypeSize.xxLarge)
                .frame(height: 118, alignment: .bottom).zIndex(1)
                ledge.glass(in: RoundedRectangle(cornerRadius: 28, style: .continuous), interactive: false)
                content.padding(.top, 12)
            }
            .padding(.horizontal, 16).padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .background { Ambient() }
    }
}

// What is in step, and what can be changed, in the same corner of every screen.
struct Corner: View {
    let library: Library
    @State private var open = false

    var body: some View {
        HStack(spacing: 8) {
            SyncButton(library: library).glass(in: Circle())
            Button { open = true } label: {
                Image(systemName: "ellipsis").font(.body.weight(.semibold)).foregroundStyle(Color.ink)
                    .frame(width: 44, height: 44).contentShape(Circle())
            }
            .buttonStyle(Press()).glass(in: Circle())
            .accessibilityLabel("Settings")
            .popover(isPresented: $open, attachmentAnchor: .rect(.bounds), arrowEdge: .top) {
                Preferences(library: library, open: $open).presentationCompactAdaptation(.popover)
            }
        }
        .padding(.trailing, 20).padding(.top, 4)
    }
}

// The ring is whole when everything is in step, and turns while it gets there.
struct SyncButton: View {
    let library: Library
    @Environment(\.accessibilityReduceMotion) private var still

    private var busy: Bool { library.syncing || library.loading || library.progress != nil }
    private var label: String {
        !library.linked ? "Connect Google Drive" : busy ? "Syncing" : library.failed ? "Sync stopped. Try again" : "In sync. Sync now"
    }
    private var symbol: String {
        !library.linked ? "icloud" : library.failed && !busy ? "exclamationmark" : busy ? "arrow.triangle.2.circlepath" : "checkmark"
    }

    var body: some View {
        Button {
            Task { if library.linked { await library.sync(asked: true) } else { await library.connect(readingBrief: true) } }
        } label: {
            ZStack {
                Image(systemName: symbol).font(.footnote.weight(.bold)).contentTransition(.symbolEffect(.replace))
                TimelineView(.animation(paused: !busy || still)) { time in
                    let part = library.progress.map { max(0.08, Double($0.done) / Double(max(1, $0.total))) }
                    let turn = busy && part == nil && !still ? time.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 1) : 0
                    Circle().trim(from: 0, to: !library.linked ? 0 : busy ? part ?? 0.28 : 1)
                        .stroke(style: StrokeStyle(lineWidth: 2.5, lineCap: .round))
                        .rotationEffect(.degrees(turn * 360 - 90))
                }
                .frame(width: 28, height: 28)
            }
            .foregroundStyle(library.failed && !busy ? Color.orange : library.linked ? Color.pine : Color.ink)
            .frame(width: 44, height: 44).contentShape(Circle())
        }
        .buttonStyle(Press())
        .sensoryFeedback(.success, trigger: library.syncing) { was, now in was && !now && !library.failed }
        .accessibilityLabel(label)
        .accessibilityIdentifier("sync")
    }
}

// Settings open out of their button. What is on is filled, what is off is not.
struct Preferences: View {
    let library: Library
    @Binding var open: Bool
    @Environment(\.openURL) private var openURL

    private var detail: String {
        if !library.linked { return "Not connected" }
        if library.syncing { return "Syncing" }
        if library.failed { return "Sync stopped" }
        return library.synced.map { "In sync, " + $0.formatted(date: .omitted, time: .shortened) } ?? "Connected"
    }
    // Google and iOS open their own windows, which need this one gone.
    private func leave(_ run: @escaping () async -> Void) {
        open = false
        Task {
            try? await Task.sleep(for: .milliseconds(450))
            await run()
        }
    }
    private func system() { openURL(URL(string: UIApplication.openSettingsURLString)!) }

    var body: some View {
        VStack(spacing: 8) {
            HStack(spacing: 12) {
                Image("Drive").resizable().scaledToFit().frame(width: 28, height: 28).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    Text(library.user?.profile?.email ?? "Google Drive").font(.subheadline.weight(.semibold)).truncationMode(.middle)
                    Text(detail).font(.caption).monospacedDigit().foregroundStyle(.secondary)
                }
                .lineLimit(1).accessibilityElement(children: .combine)
                Spacer(minLength: 0)
                if library.linked { SyncButton(library: library) } else {
                    Button("Connect") { leave { await library.connect(readingBrief: true) } }
                        .font(.subheadline.weight(.semibold)).foregroundStyle(.white)
                        .padding(.horizontal, 16).frame(minHeight: 36).background(Color.action, in: Capsule()).buttonStyle(Press())
                }
            }
            .padding(.leading, 12).padding(.trailing, 8).frame(height: 64).tile()
            HStack(spacing: 8) {
                knob("photo.on.rectangle.angled", "Photos", on: library.authorized) {
                    if library.authorized { system() } else { leave { await library.allowPhotos() } }
                }
                knob("bell", "Notify me", on: library.notifies) {
                    if library.notifies { system() } else { leave { await library.allowNotifications() } }
                }
                if library.linked {
                    knob("rectangle.portrait.and.arrow.right", "Sign out", on: false) { leave { library.disconnect() } }
                }
            }
        }
        .foregroundStyle(Color.ink)
        .padding(12).frame(width: 312)
    }

    private func knob(_ symbol: String, _ name: String, on: Bool, run: @escaping () -> Void) -> some View {
        Button(action: run) {
            VStack(spacing: 6) {
                Image(systemName: symbol).font(.body.weight(.semibold)).symbolVariant(on ? .fill : .none)
                    .foregroundStyle(on ? .white : Color.ink)
                    .frame(width: 44, height: 44).background(on ? Color.action : Color.edge.opacity(0.08), in: Circle())
                Text(name).font(.caption.weight(.medium)).lineLimit(1)
            }
            .frame(maxWidth: .infinity).frame(height: 88).tile()
        }
        .buttonStyle(Press())
        .accessibilityElement(children: .ignore).accessibilityLabel(name).accessibilityAddTraits(.isButton)
        .accessibilityValue(name == "Sign out" ? "" : on ? "On" : "Off")
    }
}

private extension View {
    func tile() -> some View {
        background(Color.edge.opacity(0.05), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .contentShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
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
            .overlay(alignment: .topTrailing) { Corner(library: library) }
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
