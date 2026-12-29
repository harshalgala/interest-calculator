import XCTest
@testable import LoanCalculator

/// reminders.ics was made by web/public/js/reminders.js. web/tests/native.test.js checks that it still makes the same.
final class CalendarFileTests: XCTestCase {
    private let india = TimeZone(identifier: "Asia/Kolkata")!

    private func time(_ text: String, _ zone: TimeZone) -> Date {
        let format = DateFormatter()
        format.locale = Locale(identifier: "en_US_POSIX")
        format.timeZone = zone
        format.dateFormat = "yyyy-MM-dd HH:mm"
        return format.date(from: text)!
    }

    func testReadsEveryReminder() throws {
        let entries = CalendarFile.entries(in: Self.sample, timeZone: india)
        XCTAssertEqual(entries.count, 2)
        let first = try XCTUnwrap(entries.first)
        XCTAssertEqual(first.title, "Home, car; ગાડી: ₹1,321.51 due 1 Jan 2027")
        XCTAssertEqual(first.notes, "Home, car; ગાડી: ₹1,321.51 (interest ₹849.32 + principal ₹472.19)\nA \\ and a very long line that has to be folded because it is much longer than 75 bytes.")
        XCTAssertEqual(first.url, URL(string: "https://harshalgala.github.io/interest-calculator/"))
        XCTAssertEqual(first.start, time("2026-12-31 09:00", india))
        XCTAssertEqual(first.end, time("2026-12-31 09:15", india))
        XCTAssertEqual(entries[1].start, time("2027-01-31 23:50", india))
        XCTAssertEqual(entries[1].end, time("2027-02-01 00:05", india)) // past midnight
    }

    func testKeepsTheClockTimeWhereverThePhoneIs() {
        for name in ["America/New_York", "Asia/Kolkata", "Europe/London"] {
            let zone = TimeZone(identifier: name)!
            XCTAssertEqual(CalendarFile.entries(in: Self.sample, timeZone: zone).first?.start, time("2026-12-31 09:00", zone))
        }
    }

    func testATimeSkippedByTheClocksStillWorks() {
        // In New York the clocks go from 2:00 to 3:00 on 14 March 2027.
        let text = Self.sample.replacingOccurrences(of: "20261231T09", with: "20270314T02")
        XCTAssertEqual(CalendarFile.entries(in: text, timeZone: TimeZone(identifier: "America/New_York")!).count, 2)
    }

    func testAnythingElseGivesNothing() {
        XCTAssertEqual(CalendarFile.entries(in: ""), [])
        XCTAssertEqual(CalendarFile.entries(in: "BEGIN:VEVENT\r\nSUMMARY:No time\r\nEND:VEVENT\r\n"), [])
    }

    private static let sample = try! String(
        contentsOf: URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("reminders.ics"), encoding: .utf8
    )
}
