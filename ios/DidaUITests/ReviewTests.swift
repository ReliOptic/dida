import XCTest

final class ReviewTests: XCTestCase {
    private let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    @MainActor
    func testToday() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        let allow = app.buttons["Allow photo access"]
        let clear = app.buttons["Deselect all"]
        if allow.waitForExistence(timeout: 40) {
            capture("Permission")
            allow.tap()
            let titles = ["Allow Full Access", "Allow Access to All Photos", "전체 접근 허용", "모든 사진에 대한 접근 허용", "모든 사진에 접근 허용"]
            let grant = home.buttons.matching(NSPredicate(format: "label IN %@", titles)).firstMatch
            if grant.waitForExistence(timeout: 60) { grant.tap() }
        }
        guard clear.waitForExistence(timeout: 45) else {
            capture("Unexpected")
            XCTFail(app.debugDescription)
            return
        }
        XCTAssertTrue(app.buttons["Connect Google Drive"].exists)
        sleep(1)
        both("Today")
        clear.tap()
        XCTAssertTrue(app.buttons["Select all"].waitForExistence(timeout: 40))
        capture("Excluded")
        app.buttons["Select all"].tap()
        XCTAssertTrue(clear.waitForExistence(timeout: 40))
        app.buttons["Brief"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["days"].firstMatch.waitForExistence(timeout: 40))
        capture("Brief empty")
        // app.open relaunches Dida, like a widget tap after iOS has closed it.
        app.open(DidaRoute.photosURL)
        XCTAssertTrue(clear.waitForExistence(timeout: 40))
        app.open(DidaRoute.briefURL)
        XCTAssertTrue(app.descendants(matching: .any)["days"].firstMatch.waitForExistence(timeout: 40), app.debugDescription)
    }

    // The same five states before and after a redesign: both tabs in light and
    // dark, and the brief with Drive connected. Each is a fresh launch.
    @MainActor
    func testTodayReview() {
        continueAfterFailure = true
        let app = XCUIApplication()
        for look in ["light", "dark"] {
            appearance(look)
            app.launchArguments = ["-DidaSample"]
            app.launch()
            XCTAssertTrue(app.buttons["Deselect all"].waitForExistence(timeout: 60))
            var forced = ""
            if look == "dark", !settles({ self.brightness() < 0.4 }) {
                // The simulator ignored the system switch. Ask the app instead.
                forced = " forced"
                app.launchArguments.append("-DidaDark")
                app.launch()
                XCTAssertTrue(app.buttons["Deselect all"].waitForExistence(timeout: 60))
                XCTAssertTrue(settles { self.brightness() < 0.4 })
            }
            sleep(3)
            capture("Review Photos \(look)\(forced)")
            app.buttons["Brief"].firstMatch.tap()
            XCTAssertTrue(sample(in: app).waitForExistence(timeout: 40))
            sleep(8)
            capture("Review Brief \(look)\(forced)")
            app.launchArguments.append("-DidaConnected")
            app.launch()
            XCTAssertTrue(app.buttons["Brief"].firstMatch.waitForExistence(timeout: 60))
            app.buttons["Brief"].firstMatch.tap()
            XCTAssertTrue(sample(in: app).waitForExistence(timeout: 40))
            sleep(8)
            capture("Review Connected \(look)\(forced)")
        }
        appearance("light")

        // Yesterday has its own brief. A day without one offers a way forward.
        func day(_ back: Int) -> XCUIElement {
            app.buttons["day-" + DailyBrief.key(Calendar.current.date(byAdding: .day, value: -back, to: Date())!)]
        }
        day(1).tap()
        XCTAssertTrue(sample(in: app).waitForNonExistence(timeout: 20))
        XCTAssertTrue(day(1).isSelected)
        sleep(3)
        capture("Review Yesterday")
        day(2).tap()
        XCTAssertTrue(app.buttons["Back to today"].waitForExistence(timeout: 20))
        sleep(2)
        capture("Review Empty day")
        app.buttons["Dida"].firstMatch.tap()
        app.buttons["Back to today"].tap()
        XCTAssertTrue(sample(in: app).waitForExistence(timeout: 20))
    }

    private func sample(in app: XCUIApplication) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'How squirrels store acorns'")).firstMatch
    }

    // Tap 1: widget to today's brief. Tap 2: the original on its platform.
    @MainActor
    func testWidgetTwoTaps() {
        continueAfterFailure = false
        // Safari's first launch on a new simulator is slow and not what this checks.
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.launch()
        XCTAssertTrue(safari.wait(for: .runningForeground, timeout: 60))
        let app = XCUIApplication()
        app.launchArguments = ["-DidaSample"]
        app.launch()
        XCTAssertTrue(app.buttons["Brief"].firstMatch.waitForExistence(timeout: 40))
        XCUIDevice.shared.press(.home)
        addWidget()
        app.terminate()

        let widget = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'How squirrels store acorns'")).firstMatch
        XCTAssertTrue(widget.waitForExistence(timeout: 40), home.debugDescription)
        both("Widget")
        home.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Brief'")).firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["days"].firstMatch.waitForExistence(timeout: 40), app.debugDescription)
        let row = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'How squirrels store acorns'")).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 40), app.debugDescription)
        both("Tap 1 brief")
        row.tap()
        let opened = safari.wait(for: .runningForeground, timeout: 60)
        sleep(4)
        capture("Tap 2 platform")
        XCTAssertTrue(opened, app.debugDescription)
    }

    @MainActor
    private func addWidget() {
        func button(_ titles: [String]) -> XCUIElement {
            home.buttons.matching(NSPredicate(format: "label IN %@", titles)).firstMatch
        }
        let edit = button(["Edit", "편집"])
        for _ in 0..<4 where !edit.exists {
            XCUIDevice.shared.press(.home)
            sleep(3)
            home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.62)).press(forDuration: 2)
            _ = edit.waitForExistence(timeout: 40)
        }
        XCTAssertTrue(edit.exists, home.debugDescription)
        edit.tap()
        let add = button(["Add Widget", "위젯 추가"])
        XCTAssertTrue(add.waitForExistence(timeout: 40), home.debugDescription)
        add.tap()
        let search = home.searchFields.firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 40), home.debugDescription)
        search.tap()
        search.typeText("Dida")
        sleep(2)
        capture("Widget search")
        let result = home.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Dida' AND NOT (elementType IN %@)",
            [XCUIElement.ElementType.searchField.rawValue, XCUIElement.ElementType.icon.rawValue])).firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 40), home.debugDescription)
        result.tap()
        let confirm = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget' OR label CONTAINS '위젯 추가'")).firstMatch
        XCTAssertTrue(confirm.waitForExistence(timeout: 40), home.debugDescription)
        sleep(1)
        capture("Widget gallery")
        confirm.tap()
        let done = button(["Done", "완료"])
        if done.waitForExistence(timeout: 15) { done.tap() } else { XCUIDevice.shared.press(.home) }
        sleep(1)
    }

    @MainActor
    private func both(_ name: String) {
        capture(name + " light")
        let before = brightness()
        appearance("dark")
        XCTAssertTrue(settles { self.brightness() < before - 0.15 }, "\(name) did not turn dark")
        capture(name + " dark")
        appearance("light")
        XCTAssertTrue(settles { abs(self.brightness() - before) < 0.05 }, "\(name) did not turn light")
    }

    // The workflow applies this with simctl, which also restyles the Home Screen.
    private func appearance(_ value: String) {
        do { try Data(value.utf8).write(to: URL(fileURLWithPath: "/tmp/dida-appearance")) } catch { print("appearance: \(error)") }
        XCUIDevice.shared.appearance = value == "dark" ? .dark : .light
    }

    // CI simulators can take many seconds to restyle, so look at the screen.
    private func settles(_ done: () -> Bool) -> Bool {
        let end = Date().addingTimeInterval(60)
        while Date() < end { if done() { sleep(1); return true }; sleep(1) }
        return false
    }

    // Mean brightness of the upper half of the screen, 0 to 1.
    private func brightness() -> Double {
        guard let image = XCUIScreen.main.screenshot().image.cgImage,
              let top = image.cropping(to: CGRect(x: 0, y: 0, width: image.width, height: image.height / 2)) else { return 0 }
        var pixels = [UInt8](repeating: 0, count: 256)
        let drawn = pixels.withUnsafeMutableBytes { bytes -> Bool in
            guard let context = CGContext(data: bytes.baseAddress, width: 16, height: 16, bitsPerComponent: 8, bytesPerRow: 16,
                                          space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return false }
            context.interpolationQuality = .medium
            context.draw(top, in: CGRect(x: 0, y: 0, width: 16, height: 16))
            return true
        }
        return drawn ? Double(pixels.reduce(0) { $0 + Int($1) }) / (256 * 255) : 0
    }

    @MainActor
    private func capture(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }
}

extension ReviewTests {
    func testWidgetLinksAndCache() throws {
        let target = "https://example.org/note?x=one%20two&y=2#top"
        let link = try XCTUnwrap(DidaRoute.link(to: target))
        XCTAssertEqual(DidaRoute(link), .open(try XCTUnwrap(URL(string: target))))
        XCTAssertEqual(DidaRoute(DidaRoute.briefURL), .today)
        XCTAssertEqual(DidaRoute(DidaRoute.photosURL), .photos)
        for raw in ["dida://open?url=file:///private", "dida://open?url=dida://photos",
                    "dida://open?url=https://user@example.org", "dida://brief?day=yesterday",
                    "dida://open?url=https://example.org&url=https://other.org"] {
            XCTAssertNil(DidaRoute(try XCTUnwrap(URL(string: raw))))
        }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: url) }
        XCTAssertNil(BriefCache.load(from: url))
        let brief = DailyBrief(day: "2026-12-31", updatedAt: "2026-12-31T22:00:00+09:00",
                               summary: "1 link", counts: ["photos": 0, "files": 0, "links": 1],
                               items: [.init(id: "1", title: "Link", kind: "local", excerpt: "",
                                             platformLabel: "Web", launchUrl: target)])
        try BriefCache.save(brief, to: url)
        XCTAssertEqual(BriefCache.load(from: url)?.items.first?.launchUrl, target)
        try Data("{}".utf8).write(to: url)
        XCTAssertNil(BriefCache.load(from: url))
    }
}
