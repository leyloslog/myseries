import XCTest

/// GitHub의 맥에서 시험용 서버(ci/mock.py)를 켜고 돌린다.
final class BookshelfUITests: XCTestCase {
    override func setUp() { continueAfterFailure = false }

    private func shot(_ name: String) {
        let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        picture.name = name
        picture.lifetime = .keepAlways
        add(picture)
    }

    private func any(_ web: XCUIElement, _ label: String) -> XCUIElement {
        web.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch
    }

    private func tap(_ element: XCUIElement, _ wait: TimeInterval = 30) {
        if !element.waitForExistence(timeout: wait) {
            shot("9-missing")
            print(XCUIApplication().debugDescription)
            return XCTFail("\(element)")
        }
        element.tap()
    }

    func testSearchAddAndKeep() {
        let app = XCUIApplication()
        app.launchArguments = ["-server", "localhost:8443", "-AppleLanguages", "(ko)", "-AppleLocale", "ko_KR"]
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.staticTexts["나의 책장"].waitForExistence(timeout: 60))
        sleep(2)
        shot("1-home")
        let top = web.staticTexts["나의 책장"].frame.minY
        XCTAssertGreaterThan(top, 40, "제목이 시계에 가리면 안 된다")
        tap(web.buttons["추가"])
        // 켜고 끄는 단추는 iOS 판에 따라 단추가 아닌 스위치로 잡힌다
        tap(any(web, "빠른 입력"))
        let line = web.textViews["추가할 작품 검색"].exists ? web.textViews["추가할 작품 검색"] : web.textFields["추가할 작품 검색"]
        tap(line)
        line.typeText("Test Book 4.5 good\n")
        XCTAssertTrue(web.staticTexts["Tester · Mock · 2020"].waitForExistence(timeout: 60))
        shot("2-search")
        tap(web.buttons["넣기"])
        XCTAssertTrue(web.staticTexts["책장에 꽂았습니다"].waitForExistence(timeout: 60))
        shot("3-added")
        app.terminate()
        app.launch()
        let kept = web.buttons.matching(NSPredicate(format: "label CONTAINS 'Test Book'")).firstMatch
        XCTAssertTrue(kept.waitForExistence(timeout: 60), "껐다 켜도 남아 있어야 한다")
        tap(web.buttons["추가"])
        tap(web.buttons["바코드로 넣기"])
        XCTAssertTrue(web.staticTexts["바코드 찍기"].waitForExistence(timeout: 10))
        sleep(3)
        shot("4-barcode")
        tap(web.buttons["닫기"])
        tap(web.buttons["취소"])
        sleep(2)
        shot("5-cancelled")
        XCTAssertEqual(web.staticTexts["나의 책장"].frame.minY, top, accuracy: 4, "취소하면 보던 자리 그대로여야 한다")
        tap(any(web, "설정"))
        tap(web.buttons["백업"])
        tap(web.buttons["백업 파일 저장"])
        sleep(4)
        shot("7-backup")
        XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "identifier == 'ActivityListView'")).firstMatch.waitForExistence(timeout: 30), "저장할 곳을 고르는 창")
    }

    func testFirstLaunchAsksServer() {
        let app = XCUIApplication()
        app.launchArguments = ["-server", "", "-server-later", "NO", "-AppleLanguages", "(ko)", "-AppleLocale", "ko_KR"]
        app.launch()
        let alert = app.alerts["검색 서버"]
        XCTAssertTrue(alert.waitForExistence(timeout: 60))
        shot("6-first")
        alert.textFields.firstMatch.tap()
        alert.textFields.firstMatch.typeText("nowhere.invalid")
        alert.buttons["연결"].tap()
        XCTAssertTrue(app.alerts.staticTexts["이 주소에서 책장 서버를 찾지 못했습니다. 주소와 인터넷 연결을 확인해 주세요."].waitForExistence(timeout: 60))
        app.alerts.buttons["나중에"].tap()
        XCTAssertTrue(app.webViews.firstMatch.staticTexts["나의 책장"].waitForExistence(timeout: 60))
    }
}
