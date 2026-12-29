import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {}

/// Named in Info.plist. The app has one window, and it always shows the page.
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = PageViewController()
        window.makeKeyAndVisible()
        self.window = window
    }
}
