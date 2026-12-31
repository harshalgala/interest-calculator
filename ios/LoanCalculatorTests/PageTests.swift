import WebKit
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

    /// Loan letters are read by scripts that start workers and load big files of their own. In the app they all come
    /// from PageFiles, which no other browser does, so only here can it be seen to work.
    @MainActor
    func testALoanLetterIsReadInsideTheApp() async throws {
        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(PageFiles(), forURLScheme: PageFiles.scheme)
        let web = WKWebView(frame: CGRect(x: 0, y: 0, width: 390, height: 800), configuration: setup)
        web.load(URLRequest(url: PageFiles.start))
        for _ in 0..<60 {
            if try await web.evaluateJavaScript("document.readyState === 'complete' && !!window.LetterRead") as? Bool == true { break }
            try await Task.sleep(for: .seconds(1))
        }
        let rows = [["Loan Amount", "Rs. 35,00,000"], ["Rate of Interest", "8.65% p.a."], ["Tenure", "240 months"], ["EMI", "Rs. 30,707"]]
        let found = try await web.callAsyncJavaScript("""
            const c = document.createElement('canvas'), x = c.getContext('2d');
            c.width = 1400; c.height = 700;
            x.fillStyle = '#fff'; x.fillRect(0, 0, 1400, 700); x.fillStyle = '#000'; x.font = '32px Helvetica';
            const text = rows.map(([a, b], i) => {
              x.strokeRect(150, 100 + i * 80, 420, 80); x.strokeRect(570, 100 + i * 80, 600, 80);
              x.fillText(a, 175, 152 + i * 80); x.fillText(b, 595, 152 + i * 80);
              return `BT /F1 12 Tf 60 ${700 - i * 30} Td (${a}) Tj ET BT /F1 12 Tf 280 ${700 - i * 30} Td (${b}) Tj ET`;
            }).join(' ');
            const pdf = `%PDF-1.4\\n1 0 obj\\n<</Type/Catalog/Pages 2 0 R>>\\nendobj\\n2 0 obj\\n<</Type/Pages/Kids[3 0 R]/Count 1>>\\nendobj\\n`
              + `3 0 obj\\n<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>\\nendobj\\n`
              + `4 0 obj\\n<</Length ${text.length}>>\\nstream\\n${text}\\nendstream\\nendobj\\n`
              + `5 0 obj\\n<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>\\nendobj\\ntrailer\\n<</Root 1 0 R>>\\n%%EOF`;
            const picture = await new Promise((done) => c.toBlob(done, 'image/png'));
            const said = [];
            for (const file of [new Blob([pdf], { type: 'application/pdf' }), picture]) {
              try {
                const got = await LetterRead.read(file, { langs: ['eng', 'hin', 'guj'] });
                said.push([got.amount, got.rate, got.months, got.emi].map((v) => v?.value).join(' '));
              } catch (e) { said.push(`${e.kind}: ${e.cause || e}`); }
            }
            return said;
            """, arguments: ["rows": rows], contentWorld: .page) as? [String]
        XCTAssertEqual(found, ["3500000 8.65 240 30707", "3500000 8.65 240 30707"], "a PDF, then a picture")
    }

    func testColours() {
        XCTAssertEqual(PageColor("#0e1412")?.isDark, true)
        XCTAssertEqual(PageColor("#f5f3ee")?.isDark, false)
        XCTAssertEqual(PageColor("#f5f3ee")?.hex, "#f5f3ee")
        for text in ["", "red", "#12", "f5f3ee0", "#zzzzzz"] { XCTAssertNil(PageColor(text), text) }
    }
}
