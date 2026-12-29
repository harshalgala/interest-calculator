import UIKit

/// Saves with the "Save to Files" screen, so the app needs no access to other files.
@MainActor
final class FileSaver: NSObject, UIDocumentPickerDelegate {
    private var done: CheckedContinuation<Bool, Never>?

    func save(_ file: URL, from screen: UIViewController) async -> Bool {
        finish(false)
        guard screen.presentedViewController == nil else { return false }
        let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
        picker.delegate = self
        return await withCheckedContinuation {
            done = $0
            screen.present(picker, animated: true)
        }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        finish(!urls.isEmpty)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        finish(false)
    }

    private func finish(_ saved: Bool) {
        done?.resume(returning: saved)
        done = nil
    }
}
