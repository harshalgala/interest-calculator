import Foundation

/// A message from the page, as native.js sends it.
struct PageRequest: Decodable {
    let id: Int
    let action: String
    var name: String?
    var type: String?
    var data: String?
    var text: String?
    var background: String?

    init?(_ json: String) {
        guard let request = try? JSONDecoder().decode(PageRequest.self, from: Data(json.utf8)) else { return nil }
        self = request
    }

    var file: PageFile? {
        guard let name, let data = data.flatMap({ Data(base64Encoded: $0) }) else { return nil }
        return PageFile(name: name, data: data)
    }

    func answer(_ ok: Bool) -> String { "{\"id\":\(id),\"ok\":\(ok)}" }
}

/// A file made by the page.
struct PageFile {
    let name: String
    let data: Data

    init(name: String, data: Data) {
        let last = (name as NSString).lastPathComponent // never a path
        self.name = ["", "/", ".", ".."].contains(last) ? "file" : last
        self.data = data
    }

    /// A copy that can be given to other apps. Only the latest is kept.
    func written() -> URL? {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("shared", isDirectory: true)
        let file = folder.appendingPathComponent(name)
        do {
            try? FileManager.default.removeItem(at: folder)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try data.write(to: file)
            return file
        } catch {
            return nil
        }
    }
}
