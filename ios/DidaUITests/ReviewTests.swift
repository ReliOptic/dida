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
            // A busy simulator can swallow the first tap, so ask once more when nothing came up.
            if !grant.waitForExistence(timeout: 30), !clear.exists, allow.isHittable { allow.tap() }
            if grant.waitForExistence(timeout: 60) { grant.tap() }
        }
        guard clear.waitForExistence(timeout: 45) else {
            capture("Unexpected")
            XCTFail(app.debugDescription)
            return
        }
        XCTAssertTrue(app.buttons["Connect Google Drive"].exists)
        sleep(1)
        capture("Today")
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
            // The system switch is checked after a restart in the workflow.
            app.launchArguments = ["-DidaSample"] + (look == "dark" ? ["-DidaDark"] : [])
            app.launch()
            XCTAssertTrue(app.buttons["Deselect all"].waitForExistence(timeout: 60))
            sleep(3)
            capture("Review Photos \(look)")
            app.buttons["Brief"].firstMatch.tap()
            XCTAssertTrue(sample(in: app).waitForExistence(timeout: 40))
            sleep(8)
            capture("Review Brief \(look)")
            app.launchArguments.append("-DidaConnected")
            app.launch()
            XCTAssertTrue(app.buttons["Brief"].firstMatch.waitForExistence(timeout: 60))
            app.buttons["Brief"].firstMatch.tap()
            XCTAssertTrue(sample(in: app).waitForExistence(timeout: 40))
            sleep(8)
            capture("Review Connected \(look)")

            // Everything kept, whatever the day, with papers showing their first page.
            app.buttons["Library"].firstMatch.tap()
            XCTAssertTrue(app.staticTexts["Documents"].waitForExistence(timeout: 30))
            sleep(4)
            capture("Review Library \(look)")
            app.buttons["Files"].firstMatch.tap()
            XCTAssertTrue(app.staticTexts["Documents"].waitForNonExistence(timeout: 20))
            sleep(3)
            capture("Review Library files \(look)")
            app.textFields["Search"].tap()
            app.textFields["Search"].typeText("lease")
            XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Lease renewal.pdf'")).firstMatch.waitForExistence(timeout: 20))
            XCTAssertFalse(app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Trip budget.pdf'")).firstMatch.exists)
            app.buttons["Clear"].tap()
            app.textFields["Search"].typeText("\n")
            app.buttons["Brief"].firstMatch.tap()
            XCTAssertTrue(sample(in: app).waitForExistence(timeout: 20))

            // The brief can be read, opened in Tiffin or handed on, each in one tap.
            XCTAssertTrue(app.buttons["Your AI"].firstMatch.exists)
            XCTAssertTrue(app.descendants(matching: .any)["tiffin"].firstMatch.exists)
            app.buttons["Read"].firstMatch.tap()
            XCTAssertTrue(app.buttons["Done"].waitForExistence(timeout: 20))
            sleep(2)
            capture("Review Read \(look)")
            app.buttons["Done"].tap()
            XCTAssertTrue(app.buttons["Done"].waitForNonExistence(timeout: 20))
            app.descendants(matching: .any)["tiffin"].firstMatch.tap()
            XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 30))
            sleep(6)
            capture("Review Tiffin \(look)")
            app.buttons["Close"].firstMatch.tap()
            XCTAssertTrue(app.webViews.firstMatch.waitForNonExistence(timeout: 20))
            app.buttons["Your AI"].firstMatch.tap()
            sleep(4)
            capture("Review Your AI \(look)")
        }

        // Start again without the share sheet in the way.
        app.launch()
        XCTAssertTrue(app.buttons["Brief"].firstMatch.waitForExistence(timeout: 60))
        app.buttons["Brief"].firstMatch.tap()
        XCTAssertTrue(sample(in: app).waitForExistence(timeout: 40))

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

        // The strip names the month going by, and unfolds into it where it is.
        app.descendants(matching: .any)["days"].firstMatch.swipeRight()
        sleep(1)
        capture("Review Month name")
        app.buttons["day"].tap()
        let month = app.staticTexts["month"]
        XCTAssertTrue(month.waitForExistence(timeout: 20))
        sleep(1)
        capture("Review Calendar")
        let name = month.label
        app.buttons["Previous month"].tap()
        sleep(1)
        XCTAssertNotEqual(month.label, name)
        capture("Review Calendar earlier")
        app.buttons["Today"].firstMatch.tap()
        XCTAssertTrue(month.waitForNonExistence(timeout: 20))

        // Months ahead open too, and a day in them can be chosen.
        app.buttons["day"].tap()
        XCTAssertTrue(month.waitForExistence(timeout: 20))
        app.buttons["Next month"].tap()
        sleep(1)
        XCTAssertNotEqual(month.label, name)
        capture("Review Calendar ahead")
        let calendar = Calendar.current
        let next = calendar.date(byAdding: .month, value: 1, to: calendar.dateInterval(of: .month, for: Date())!.start)!
        let first = app.buttons["day-" + DailyBrief.key(next)]
        first.tap()
        XCTAssertTrue(month.waitForNonExistence(timeout: 20))
        XCTAssertTrue(first.isSelected)
        XCTAssertTrue(app.buttons["Back to today"].waitForExistence(timeout: 20))
        sleep(1)
        capture("Review Day ahead")
        app.buttons["Back to today"].tap()
        XCTAssertTrue(sample(in: app).waitForExistence(timeout: 20))
        app.buttons["Settings"].firstMatch.tap()
        XCTAssertTrue(app.buttons["Notify me"].waitForExistence(timeout: 20))
        sleep(1)
        capture("Review Settings")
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
        capture("Widget")
        home.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Brief'")).firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["days"].firstMatch.waitForExistence(timeout: 40), app.debugDescription)
        let row = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'How squirrels store acorns'")).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 40), app.debugDescription)
        capture("Tap 1 brief")
        row.tap()
        let opened = safari.wait(for: .runningForeground, timeout: 60)
        sleep(15)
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
