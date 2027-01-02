import XCTest

final class ReviewTests: XCTestCase {
    @MainActor
    func testToday() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        let allow = app.buttons["사진 접근 허용"]
        let clear = app.buttons["모두 해제"]
        if allow.waitForExistence(timeout: 20) {
            capture("Permission")
            allow.tap()
            let system = XCUIApplication(bundleIdentifier: "com.apple.springboard")
            let titles = ["Allow Full Access", "Allow Access to All Photos", "전체 접근 허용", "모든 사진에 대한 접근 허용", "모든 사진에 접근 허용"]
            let grant = system.buttons.matching(NSPredicate(format: "label IN %@", titles)).firstMatch
            if grant.waitForExistence(timeout: 15) { grant.tap() }
        }
        guard clear.waitForExistence(timeout: 45) else {
            capture("Unexpected")
            XCTFail(app.debugDescription)
            return
        }
        XCTAssertTrue(app.buttons["Google Drive 연결"].exists)
        capture("Today")
        clear.tap()
        XCTAssertTrue(app.buttons["전체 선택"].waitForExistence(timeout: 5))
        app.buttons["전체 선택"].tap()
        XCTAssertTrue(clear.waitForExistence(timeout: 5))
        app.buttons["데일리 브리프"].firstMatch.tap()
        XCTAssertTrue(app.datePickers.firstMatch.waitForExistence(timeout: 8))
        capture("Brief")
        app.open(DidaRoute.photosURL)
        XCTAssertTrue(clear.waitForExistence(timeout: 8))
        app.open(DidaRoute.briefURL)
        XCTAssertTrue(app.datePickers.firstMatch.waitForExistence(timeout: 8))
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
        let brief = DailyBrief(day: "2026-12-31", updatedAt: "2026-12-31T13:00:00.000Z",
                               summary: "링크 1개", counts: ["link": 1],
                               items: [.init(id: "1", title: "링크", kind: "link", excerpt: "",
                                             platformLabel: "Web", launchUrl: target)])
        try BriefCache.save(brief, to: url)
        XCTAssertEqual(BriefCache.load(from: url)?.items.first?.launchUrl, target)
        try Data("{}".utf8).write(to: url)
        XCTAssertNil(BriefCache.load(from: url))
    }
}
