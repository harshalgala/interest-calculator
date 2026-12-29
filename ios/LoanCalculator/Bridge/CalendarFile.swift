import Foundation

/// One reminder from the calendar file.
struct CalendarEntry: Equatable {
    var title = ""
    var notes = ""
    var url: URL?
    var start: Date?
    var end: Date?
}

/// Reads the .ics files made by web/public/js/reminders.js. It isn't meant for any other calendar file.
enum CalendarFile {
    static func entries(in text: String, timeZone: TimeZone = .current) -> [CalendarEntry] {
        let clock = DateFormatter()
        clock.locale = Locale(identifier: "en_US_POSIX")
        clock.timeZone = timeZone
        clock.dateFormat = "yyyyMMdd'T'HHmmss"
        clock.isLenient = true // a time skipped when the clocks go forward becomes the next one

        var entries: [CalendarEntry] = []
        var entry: CalendarEntry?
        var inAlarm = false
        // Long lines continue on the next line, after a space.
        for line in text.replacingOccurrences(of: "\r\n ", with: "").components(separatedBy: "\r\n") {
            guard let colon = line.firstIndex(of: ":") else { continue }
            let value = String(line[line.index(after: colon)...])
            switch (line[..<colon], value) {
            case ("BEGIN", "VEVENT"): entry = CalendarEntry()
            case ("BEGIN", "VALARM"): inAlarm = true
            case ("END", "VALARM"): inAlarm = false
            case ("END", "VEVENT"):
                if let entry, entry.start != nil, entry.end != nil { entries.append(entry) }
                entry = nil
            case ("SUMMARY", _): entry?.title = plain(value)
            case ("DESCRIPTION", _) where !inAlarm: entry?.notes = plain(value)
            case ("URL", _): entry?.url = URL(string: value)
            case ("DTSTART", _): entry?.start = clock.date(from: value)
            case ("DTEND", _): entry?.end = clock.date(from: value)
            default: break
            }
        }
        return entries
    }

    /// Undoes the file's escapes: \n is a new line, and \\ \; \, are the character itself.
    private static func plain(_ value: String) -> String {
        var out = "", escaped = false
        for character in value {
            if escaped {
                out.append(character == "n" || character == "N" ? "\n" : character)
                escaped = false
            } else if character == "\\" {
                escaped = true
            } else {
                out.append(character)
            }
        }
        return out
    }
}
