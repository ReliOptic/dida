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
    }

    @MainActor
    private func capture(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }
}
