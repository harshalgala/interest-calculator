import XCTest

/// Uses the real app the way a person does. What the pages themselves do is checked in web/tests.
/// Every step leaves a picture in the results.
final class AppTests: XCTestCase {
    private let app = XCUIApplication()
    private let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    override func setUp() async throws {
        continueAfterFailure = false
        await MainActor.run {
            XCUIDevice.shared.orientation = .portrait
            XCUIDevice.shared.appearance = .light
        }
    }

    @MainActor
    func testFirstStart() {
        app.launchArguments = ["-reset"]
        app.launch()
        XCTAssertTrue(page("Skip").waitForExistence(timeout: 30), "the tour is offered")
        picture("1 tour")
        page("Skip").tap()
        XCTAssertTrue(page("Skip").waitForNonExistence(timeout: 10))
        picture("2 dashboard")
        tap(page("Menu"))
        XCTAssertTrue(menu("Retirement").waitForExistence(timeout: 10), "the menu opens")
        sleep(1)
        picture("2 menu")
        tap(page("Menu"))
        XCTAssertTrue(menu("Retirement").waitForNonExistence(timeout: 10), "and closes")

        XCUIDevice.shared.orientation = .landscapeLeft
        sleep(2)
        picture("3 sideways")
    }

    /// Run by xcodebuild, the simulator may ignore `appearance`, so on GitHub the workflow switches it every
    /// 20 seconds. Hence the long waits.
    @MainActor
    func testFollowsThePhoneToDarkAndBack() {
        open("Dashboard")
        tap(page("Menu")) // the theme button is in it
        XCTAssertTrue(page("Switch to dark theme").waitForExistence(timeout: 60), "starts light")
        XCUIDevice.shared.appearance = .dark
        XCTAssertTrue(page("Switch to light theme").waitForExistence(timeout: 60), "follows the phone to dark")
        picture("4 dark")
        XCUIDevice.shared.appearance = .light
        XCTAssertTrue(page("Switch to dark theme").waitForExistence(timeout: 60), "and back")
    }

    @MainActor
    func testTypingKeepsTheFieldInView() {
        open("Retirement")
        let field = app.textFields.element(boundBy: 1)
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        field.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 10))
        sleep(1)
        picture("5 keyboard")
        XCTAssertLessThanOrEqual(field.frame.maxY, app.keyboards.firstMatch.frame.minY, "the keyboard doesn’t cover the field")
        XCTAssertLessThanOrEqual(app.webViews.firstMatch.frame.maxY, app.keyboards.firstMatch.frame.minY + 1, "nor the bar at the bottom")
    }

    @MainActor
    func testSavingAFile() {
        open("My loans")
        tap(page("Export CSV"))
        let save = app.navigationBars.buttons["Save"].firstMatch
        XCTAssertTrue(save.waitForExistence(timeout: 20), "the Save to Files screen opens")
        picture("6 save")
        // On a slow computer, Apple's screen can show before it reacts to a tap. A person would tap again.
        for _ in 1...3 where save.exists {
            save.tap()
            if save.waitForNonExistence(timeout: 20) { break }
        }
        XCTAssertFalse(save.exists, "it closes after saving")
        tap(page("Export CSV"))
        XCTAssertTrue(save.waitForExistence(timeout: 20), "it can be used again")
    }

    @MainActor
    func testSummaryPdfAndSharing() {
        open("Dashboard")
        tap(page("Summary PDF"))
        tap(page("Share…"))
        // iOS's own screen: its name for it, or something only it offers.
        let sheet = app.descendants(matching: .any)
            .matching(NSPredicate(format: "identifier == 'ActivityListView' OR label == 'Save to Files'")).firstMatch
        XCTAssertTrue(sheet.waitForExistence(timeout: 20), "the share sheet opens")
        picture("7 share")
    }

    @MainActor
    func testRemindersGoIntoTheCalendar() {
        open("My loans")
        tap(page("Reminders"))
        tap(page("Remind me"))
        let add = page("Add 12 reminders to my calendar")
        tap(add)
        let allow = home.buttons["Allow"].firstMatch
        if allow.waitForExistence(timeout: 10) {
            picture("8 calendar permission")
            allow.tap()
        }
        XCTAssertTrue(page("Added 12 reminders to your calendar").waitForExistence(timeout: 15))
        picture("9 added")
        tap(add)
        XCTAssertTrue(app.alerts.buttons["Cancel"].waitForExistence(timeout: 10), "asks before adding them twice")
        picture("10 already added")
        app.alerts.buttons["Cancel"].tap()
    }

    @MainActor
    func testPrinting() {
        open("My loans")
        tap(page("Print / PDF"))
        XCTAssertTrue(app.staticTexts["Printer"].firstMatch.waitForExistence(timeout: 30) || app.buttons["Print"].exists, "the print screen opens")
        sleep(2)
        picture("11 print")
    }

    @MainActor
    func testAGuestSaveIsKeptAfterClosing() {
        open("My loans")
        tap(page("Save on this phone"))
        let name = app.textFields.matching(NSPredicate(format: "value CONTAINS 'My loans'")).firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        name.tap()
        name.typeText(" kept")
        picture("12 save dialog")
        app.typeText("\n")
        sleep(2) // iOS writes the page's storage a moment later
        app.terminate()
        app.launchArguments = []
        app.launch()
        tap(page("Menu"))
        tap(menu("Saved"))
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'kept'")).firstMatch.waitForExistence(timeout: 20))
        picture("13 kept")
    }

    // MARK: Helpers

    /// Starts the app as new, skips the tour and opens a page from the menu.
    @MainActor
    private func open(_ name: String) {
        app.launchArguments = ["-reset"]
        app.launch()
        tap(page("Skip"))
        tap(page("Menu"))
        tap(menu(name))
        XCTAssertTrue(menu(name).waitForNonExistence(timeout: 10), "the menu closes")
    }

    /// A page's button in the menu. The page itself has the same name.
    @MainActor
    private func menu(_ name: String) -> XCUIElement {
        app.webViews.firstMatch.buttons[name].firstMatch
    }

    /// Something on the page, by what VoiceOver would read out.
    @MainActor
    private func page(_ label: String) -> XCUIElement {
        app.webViews.firstMatch.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch
    }

    @MainActor
    private func tap(_ element: XCUIElement) {
        XCTAssertTrue(element.waitForExistence(timeout: 30), "\(element) is there")
        element.tap()
    }

    @MainActor
    private func picture(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }
}
