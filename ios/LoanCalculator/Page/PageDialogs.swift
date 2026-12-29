import UIKit
import WebKit

/// alert(), confirm() and prompt() from the page.
final class PageDialogs: NSObject, WKUIDelegate {
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async {
        _ = await webView.window?.rootViewController?.ask(message, buttons: ["OK"])
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
        await webView.window?.rootViewController?.ask(message, buttons: ["Cancel", "OK"])?.button == "OK"
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo) async -> String? {
        let answer = await webView.window?.rootViewController?.ask(prompt, field: defaultText ?? "", buttons: ["Cancel", "OK"])
        return answer?.button == "OK" ? answer?.text : nil
    }
}

extension UIViewController {
    /// Shows a box and waits for the answer. The last button is the main one; "Cancel" is styled as such.
    /// nil if something else is already on the screen.
    func ask(_ title: String, message: String? = nil, field: String? = nil, buttons: [String]) async -> (button: String, text: String)? {
        guard presentedViewController == nil else { return nil }
        let box = UIAlertController(title: title, message: message, preferredStyle: .alert)
        if let field {
            box.addTextField { $0.text = field; $0.clearButtonMode = .whileEditing }
        }
        return await withCheckedContinuation { done in
            for button in buttons {
                let action = UIAlertAction(title: button, style: button == "Cancel" ? .cancel : .default) { [weak box] _ in
                    done.resume(returning: (button, box?.textFields?.first?.text ?? ""))
                }
                box.addAction(action)
                if button == buttons.last { box.preferredAction = action }
            }
            present(box, animated: true)
        }
    }
}
