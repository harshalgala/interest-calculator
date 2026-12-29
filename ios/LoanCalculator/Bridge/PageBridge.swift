import UIKit
import WebKit

/// Does what a page in a web view can't: save, share and print, and add to the calendar.
/// The other half is web/public/js/native.js. A request is { id, action, … } and its answer { id, ok }.
@MainActor
final class PageBridge: NSObject, WKScriptMessageHandlerWithReply {
    private weak var screen: PageViewController?
    private let saver = FileSaver()
    private let calendar = CalendarAdder()

    init(screen: PageViewController) {
        self.screen = screen
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        guard message.frameInfo.isMainFrame, let screen, let request = (message.body as? String).flatMap(PageRequest.init) else {
            return (nil, "Not a request from the page")
        }
        return (request.answer(await handle(request, on: screen)), nil)
    }

    private func handle(_ request: PageRequest, on screen: PageViewController) async -> Bool {
        switch request.action {
        case "save":
            guard let file = request.file?.written() else { return false }
            return await saver.save(file, from: screen)
        case "share":
            guard let file = request.file?.written() else { return false }
            return await screen.share(file)
        case "calendar":
            guard let file = request.file else { return false }
            return await calendar.add(CalendarFile.entries(in: String(decoding: file.data, as: UTF8.self)), from: screen)
        case "print":
            return await screen.printPage(named: request.name ?? "")
        case "copy":
            UIPasteboard.general.string = request.text
            return true
        case "theme":
            guard let background = request.background.flatMap(PageColor.init) else { return false }
            screen.showTheme(background)
            return true
        default:
            return false
        }
    }
}
