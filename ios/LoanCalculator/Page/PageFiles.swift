import Foundation
import WebKit

/// Gives the page its files, from the copy of web/public inside the app.
///
/// iOS doesn't let an app answer for an https address, so the page has an address of its own here.
/// Links meant for other people use the website's: see pageUrl in web/public/js/native.js.
/// Changing this address would lose what guests saved.
final class PageFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "loancalculator"
    static let start = URL(string: "\(scheme)://app/")!
    static let folder = Bundle.main.bundleURL.appendingPathComponent("public", isDirectory: true)

    static let types = [
        "html": "text/html; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "js": "text/javascript; charset=utf-8",
        "webmanifest": "application/manifest+json",
        "svg": "image/svg+xml",
        "png": "image/png",
        "md": "text/plain; charset=utf-8",
        "wasm": "application/wasm", // these two read loan letters
        "traineddata": "application/octet-stream",
    ]

    /// The file an address stands for, or nil if there is none.
    static func file(for url: URL, in folder: URL = folder) -> URL? {
        let folder = folder.standardizedFileURL
        let name = url.path == "/" || url.path.isEmpty ? "index.html" : url.path
        let file = folder.appendingPathComponent(name).standardizedFileURL
        guard file.path.hasPrefix(folder.path + "/"), types[file.pathExtension] != nil else { return nil }
        return FileManager.default.fileExists(atPath: file.path) ? file : nil
    }

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard let url = task.request.url, let file = Self.file(for: url), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let headers = ["Content-Type": Self.types[file.pathExtension]!, "Content-Length": String(data.count)]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {} // it has already finished
}
