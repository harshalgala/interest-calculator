import UIKit
import WebKit

/// The app's one screen: the web app from web/public, which is packed inside the app.
final class PageViewController: UIViewController {
    private(set) var web: WKWebView!
    private let dialogs = PageDialogs()

    override func viewDidLoad() {
        super.viewDidLoad()
        web = makeWebView()
        view.addSubview(web)
        web.translatesAutoresizingMaskIntoConstraints = false
        // Keep the page clear of the clock, the camera and the keyboard. It leaves room for the bar at the bottom itself.
        view.keyboardLayoutGuide.usesBottomSafeArea = false
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            web.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor),
            web.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor),
        ])
        // Start in the colours the page had last time; it sends its own as soon as it is ready.
        showTheme(PageColor.last)
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-reset") { // for LoanCalculatorUITests: as if just installed
            Task {
                await WKWebsiteDataStore.default().removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast)
                web.load(URLRequest(url: PageFiles.start))
            }
            return
        }
        #endif
        web.load(URLRequest(url: PageFiles.start))
    }

    private func makeWebView() -> WKWebView {
        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(PageFiles(), forURLScheme: PageFiles.scheme)
        setup.userContentController.addScriptMessageHandler(PageBridge(screen: self), contentWorld: .page, name: "IOSApp")
        setup.ignoresViewportScaleLimits = true // pinching always zooms

        let web = WKWebView(frame: .zero, configuration: setup)
        web.navigationDelegate = self
        web.uiDelegate = dialogs
        web.allowsLinkPreview = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.isOpaque = false
        web.backgroundColor = .clear
        web.alpha = 0 // until the page has its numbers in it
        #if DEBUG
        web.isInspectable = true // Safari on a Mac, Develop menu
        #endif
        return web
    }

    // MARK: Colours

    /// The page can be light on a dark phone and the other way round, so it says what it looks like.
    func showTheme(_ background: PageColor) {
        PageColor.last = background
        view.backgroundColor = background.color
        web.underPageBackgroundColor = background.color
        statusBar = background.isDark ? .lightContent : .darkContent
        setNeedsStatusBarAppearanceUpdate()
    }

    private var statusBar = UIStatusBarStyle.default
    override var preferredStatusBarStyle: UIStatusBarStyle { statusBar }
}

extension PageViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.alpha = 1
    }

    /// Links to other sites open in the browser.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url, url.scheme != PageFiles.scheme else { return .allow }
        if action.navigationType == .linkActivated { await UIApplication.shared.open(url) }
        return .cancel
    }

    /// iOS stopped the page to free memory. Everything typed is stored, so start it again.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.load(URLRequest(url: PageFiles.start))
    }
}
