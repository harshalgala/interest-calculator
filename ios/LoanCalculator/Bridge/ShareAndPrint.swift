import UIKit

extension PageViewController {
    /// The share sheet. True if the file was sent or saved somewhere.
    func share(_ file: URL) async -> Bool {
        guard presentedViewController == nil else { return false }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        // On an iPad it needs a place to come from: the middle, without an arrow.
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
        sheet.popoverPresentationController?.permittedArrowDirections = []
        return await withCheckedContinuation { continuation in
            var done: CheckedContinuation<Bool, Never>? = continuation // the sheet can report more than once
            sheet.completionWithItemsHandler = { _, completed, _, _ in
                done?.resume(returning: completed)
                done = nil
            }
            present(sheet, animated: true)
        }
    }

    /// The print screen, which can also save a PDF. The page's print styles are used.
    func printPage(named name: String) async -> Bool {
        let printer = UIPrintInteractionController.shared
        let info = UIPrintInfo.printInfo()
        info.jobName = name
        info.outputType = .general
        printer.printInfo = info
        printer.printFormatter = web.viewPrintFormatter()
        return await withCheckedContinuation { done in
            let finished: UIPrintInteractionController.CompletionHandler = { _, completed, _ in done.resume(returning: completed) }
            let middle = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            let shown = traitCollection.userInterfaceIdiom == .pad
                ? printer.present(from: middle, in: view, animated: true, completionHandler: finished)
                : printer.present(animated: true, completionHandler: finished)
            if !shown { done.resume(returning: false) }
        }
    }
}
