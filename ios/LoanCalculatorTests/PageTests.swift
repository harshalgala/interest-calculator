import XCTest
@testable import LoanCalculator

final class PageTests: XCTestCase {
    func testEveryFileOfTheWebAppIsInsideAndHasAType() throws {
        let files = try XCTUnwrap(FileManager.default.enumerator(at: PageFiles.folder, includingPropertiesForKeys: [.isRegularFileKey]))
            .compactMap { $0 as? URL }.filter { try $0.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile == true }
        XCTAssertGreaterThan(files.count, 15)
        for file in files { XCTAssertNotNil(PageFiles.types[file.pathExtension], file.lastPathComponent) }
    }

    func testAddressesGiveTheirFile() {
        XCTAssertEqual(PageFiles.file(for: PageFiles.start)?.lastPathComponent, "index.html")
        for name in ["js/app.js", "css/styles.css", "vendor/chart.umd.js", "icons/icon.svg"] {
            XCTAssertEqual(PageFiles.file(for: PageFiles.start.appendingPathComponent(name))?.lastPathComponent, (name as NSString).lastPathComponent)
        }
    }

    func testNothingOutsideTheFolderIsGiven() {
        for path in ["../Info.plist", "js/../../Info.plist", "%2e%2e/Info.plist", "js", "nothing.js"] {
            XCTAssertNil(PageFiles.file(for: URL(string: "loancalculator://app/\(path)")!), path)
        }
    }

    func testColours() {
        XCTAssertEqual(PageColor("#0e1412")?.isDark, true)
        XCTAssertEqual(PageColor("#f5f3ee")?.isDark, false)
        XCTAssertEqual(PageColor("#f5f3ee")?.hex, "#f5f3ee")
        for text in ["", "red", "#12", "f5f3ee0", "#zzzzzz"] { XCTAssertNil(PageColor(text), text) }
    }
}
