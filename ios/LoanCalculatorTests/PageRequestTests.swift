import XCTest
@testable import LoanCalculator

final class PageRequestTests: XCTestCase {
    func testReadsAFile() throws {
        let request = try XCTUnwrap(PageRequest(#"{"id":7,"action":"save","name":"a.csv","type":"text/csv","data":"4oK5MSwy"}"#))
        XCTAssertEqual(request.action, "save")
        let file = try XCTUnwrap(request.file)
        XCTAssertEqual(file.name, "a.csv")
        XCTAssertEqual(String(decoding: file.data, as: UTF8.self), "₹1,2")
        XCTAssertEqual(try Data(contentsOf: XCTUnwrap(file.written())), file.data)
        XCTAssertEqual(request.answer(true), #"{"id":7,"ok":true}"#)
        XCTAssertEqual(request.answer(false), #"{"id":7,"ok":false}"#)
    }

    func testANameIsNeverAPath() {
        XCTAssertEqual(PageFile(name: "../../Library/x.csv", data: Data()).name, "x.csv")
        for name in ["", "/", "..", "a/.."] { XCTAssertEqual(PageFile(name: name, data: Data()).name, "file") }
    }

    func testAnythingElseIsRefused() {
        XCTAssertNil(PageRequest("hello"))
        XCTAssertNil(PageRequest(#"{"action":"save"}"#))
        XCTAssertNil(PageRequest(#"{"id":1,"action":"save","name":"a.csv"}"#)?.file)
        XCTAssertNil(PageRequest(#"{"id":1,"action":"save","name":"a.csv","data":"%%%"}"#)?.file)
    }
}
