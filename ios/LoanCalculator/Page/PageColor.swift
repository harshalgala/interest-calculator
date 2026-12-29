import UIKit

/// The page's background, as it sends it: "#f5f3ee".
struct PageColor: Equatable {
    let red, green, blue: Double

    init?(_ hex: String) {
        guard hex.count == 7, hex.first == "#", let value = Int(hex.dropFirst(), radix: 16) else { return nil }
        red = Double(value >> 16 & 0xff) / 255
        green = Double(value >> 8 & 0xff) / 255
        blue = Double(value & 0xff) / 255
    }

    var hex: String { String(format: "#%02x%02x%02x", Int(red * 255 + 0.5), Int(green * 255 + 0.5), Int(blue * 255 + 0.5)) }
    var color: UIColor { UIColor(red: red, green: green, blue: blue, alpha: 1) }
    var isDark: Bool { 0.2126 * red + 0.7152 * green + 0.0722 * blue < 0.5 }

    /// What the page looked like last time, so the app opens in the same colours.
    static var last: PageColor {
        get {
            if let saved = UserDefaults.standard.string(forKey: "background").flatMap(PageColor.init) { return saved }
            return PageColor(UITraitCollection.current.userInterfaceStyle == .dark ? "#0e1412" : "#f5f3ee")!
        }
        set { UserDefaults.standard.set(newValue.hex, forKey: "background") }
    }
}
