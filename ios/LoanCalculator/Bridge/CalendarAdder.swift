import EventKit
import UIKit

/// Puts the payment reminders in the calendar. iOS has no way to hand over a calendar file, so the app adds
/// the events itself, with permission to add only: it can't see what is in the calendar.
@MainActor
final class CalendarAdder {
    private let store = EKEventStore()

    /// All of them or none. False if the person said no.
    func add(_ entries: [CalendarEntry], from screen: UIViewController) async -> Bool {
        guard !entries.isEmpty, await allowed(from: screen) else { return false }
        do {
            guard let calendar = store.defaultCalendarForNewEvents else { throw CocoaError(.featureUnsupported) }
            for entry in entries {
                let event = EKEvent(eventStore: store)
                event.calendar = calendar
                event.title = entry.title
                event.notes = entry.notes
                event.url = entry.url
                event.timeZone = nil // 9:00 stays 9:00 wherever the person is
                event.startDate = entry.start
                event.endDate = entry.end
                event.availability = .free
                event.addAlarm(EKAlarm(relativeOffset: 0))
                try store.save(event, span: .thisEvent, commit: false)
            }
            try store.commit()
            return true
        } catch {
            store.reset()
            _ = await screen.ask("Couldn’t add the reminders", message: "Check that the Calendar app has a calendar to add them to, then try again.", buttons: ["OK"])
            return false
        }
    }

    private func allowed(from screen: UIViewController) async -> Bool {
        switch EKEventStore.authorizationStatus(for: .event) {
        case .denied, .restricted:
            let answer = await screen.ask(
                "Calendar access is off",
                message: "To add payment reminders, allow this app to add events to your calendar in Settings.",
                buttons: ["Cancel", "Settings"]
            )
            if answer?.button == "Settings", let settings = URL(string: UIApplication.openSettingsURLString) {
                await UIApplication.shared.open(settings)
            }
            return false
        default:
            return (try? await store.requestWriteOnlyAccessToEvents()) ?? false
        }
    }
}
