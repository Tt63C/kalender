import EventKit
import ExpoModulesCore

// EventKit functions that expo-calendar does not offer (PROMPT.md §7.2):
// - calendarItemExternalIdentifier + occurrenceDate, the device-independent key of an occurrence
// - edit/delete one occurrence, following occurrences or the whole series (EKSpan)
// - a change event when the EventKit database changes (EKEventStoreChanged)
// Permission and the calendar list come from expo-calendar.

final internal class CalendarAccessException: Exception {
  override var reason: String {
    "Full calendar access is required"
  }
}

final internal class EventNotFoundException: GenericException<String> {
  override var reason: String {
    "Event \(param) could not be found"
  }
}

final internal class CalendarNotFoundException: GenericException<String> {
  override var reason: String {
    "Calendar \(param) could not be found"
  }
}

final internal class ReadOnlyCalendarException: GenericException<String> {
  override var reason: String {
    "Calendar \(param) does not allow modifications"
  }
}

final internal class InvalidScopeException: GenericException<String> {
  override var reason: String {
    "Unknown scope \(param)"
  }
}

internal struct EventFields: Record {
  @Field var title: String = ""
  @Field var startMs: Double = 0
  @Field var endMs: Double = 0
  @Field var allDay: Bool = false
  @Field var location: String?
  @Field var notes: String?
}

// New recurring events (iCloud write target). Weekdays are ISO numbers, 1 = Monday … 7 = Sunday;
// `untilMs` is the last moment of the last day. Built like expo-calendar's createRecurrenceRule.
internal struct RecurrenceFields: Record {
  @Field var frequency: String = "daily"
  @Field var interval: Int = 1
  @Field var weekdays: [Int] = []
  @Field var count: Int?
  @Field var untilMs: Double?
}

private let changeEvent = "onStoreChanged"
private let dayInSeconds: TimeInterval = 86_400

public class CalendarExtModule: Module {
  private let store = EKEventStore()
  // EKEventStore is not documented as thread-safe: all calls run on one serial queue.
  private let queue = DispatchQueue(label: "de.elkalender.calendar-ext")
  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("CalendarExt")

    Events(changeEvent)

    OnStartObserving(changeEvent) {
      self.observer = NotificationCenter.default.addObserver(
        forName: .EKEventStoreChanged,
        object: self.store,
        queue: nil
      ) { [weak self] _ in
        self?.sendEvent(changeEvent, [:])
      }
    }

    OnStopObserving(changeEvent) {
      if let observer = self.observer {
        NotificationCenter.default.removeObserver(observer)
      }
      self.observer = nil
    }

    AsyncFunction("getEvents") { (startMs: Double, endMs: Double, calendarIds: [String]?) -> [[String: Any?]] in
      try self.ensureAccess()
      var calendars: [EKCalendar]?
      if let ids = calendarIds {
        calendars = self.store.calendars(for: .event).filter { ids.contains($0.calendarIdentifier) }
        if calendars?.isEmpty == true {
          return []
        }
      }
      let predicate = self.store.predicateForEvents(
        withStart: CalendarExtModule.date(startMs),
        end: CalendarExtModule.date(endMs),
        calendars: calendars
      )
      return self.store.events(matching: predicate).map { CalendarExtModule.serialize($0) }
    }.runOnQueue(queue)

    AsyncFunction("getEvent") { (externalId: String, occurrenceMs: Double?, calendarId: String?) -> [String: Any?]? in
      try self.ensureAccess()
      guard let event = self.findEvent(externalId, occurrenceMs: occurrenceMs, calendarId: calendarId) else {
        return nil
      }
      var result = CalendarExtModule.serialize(event)
      // Start of the whole series: needed to restore a deleted series (trash snapshot).
      if let first = self.firstOccurrence(externalId, calendarId: event.calendar?.calendarIdentifier) {
        result["seriesStartMs"] = CalendarExtModule.millis(first.startDate)
        result["seriesEndMs"] = CalendarExtModule.millis(first.endDate)
      }
      return result
    }.runOnQueue(queue)

    AsyncFunction("createEvent") { (calendarId: String, fields: EventFields, recurrence: RecurrenceFields?) -> [String: Any?] in
      try self.ensureAccess()
      guard let calendar = self.store.calendar(withIdentifier: calendarId) else {
        throw CalendarNotFoundException(calendarId)
      }
      guard calendar.allowsContentModifications else {
        throw ReadOnlyCalendarException(calendarId)
      }
      let event = EKEvent(eventStore: self.store)
      event.calendar = calendar
      CalendarExtModule.apply(fields, to: event)
      if let recurrence {
        event.recurrenceRules = [CalendarExtModule.rule(recurrence)]
      }
      try self.store.save(event, span: .thisEvent, commit: true)
      return CalendarExtModule.serialize(event)
    }.runOnQueue(queue)

    // scope: "this" | "following" | "all". For "all" the time change of the chosen occurrence is
    // applied to the first occurrence, so the whole series moves by the same amount.
    AsyncFunction("updateEvent") {
      (externalId: String, occurrenceMs: Double?, calendarId: String?, fields: EventFields, scope: String) -> [String: Any?] in
      try self.ensureAccess()
      guard let event = self.findEvent(externalId, occurrenceMs: occurrenceMs, calendarId: calendarId) else {
        throw EventNotFoundException(externalId)
      }
      guard event.calendar.allowsContentModifications else {
        throw ReadOnlyCalendarException(event.calendar.calendarIdentifier)
      }
      switch scope {
      case "this":
        CalendarExtModule.apply(fields, to: event)
        try self.store.save(event, span: .thisEvent, commit: true)
        return CalendarExtModule.serialize(event)
      case "following":
        CalendarExtModule.apply(fields, to: event)
        try self.store.save(event, span: .futureEvents, commit: true)
        return CalendarExtModule.serialize(event)
      case "all":
        guard let first = self.firstOccurrence(externalId, calendarId: event.calendar.calendarIdentifier) else {
          throw EventNotFoundException(externalId)
        }
        let start = CalendarExtModule.date(fields.startMs)
        let shift = start.timeIntervalSince(event.startDate)
        let duration = CalendarExtModule.date(fields.endMs).timeIntervalSince(start)
        let firstStart = first.startDate.addingTimeInterval(shift)
        CalendarExtModule.apply(fields, start: firstStart, end: firstStart.addingTimeInterval(duration), to: first)
        try self.store.save(first, span: .futureEvents, commit: true)
        return CalendarExtModule.serialize(first)
      default:
        throw InvalidScopeException(scope)
      }
    }.runOnQueue(queue)

    AsyncFunction("deleteEvent") { (externalId: String, occurrenceMs: Double?, calendarId: String?, scope: String) in
      try self.ensureAccess()
      guard let event = self.findEvent(externalId, occurrenceMs: occurrenceMs, calendarId: calendarId) else {
        throw EventNotFoundException(externalId)
      }
      guard event.calendar.allowsContentModifications else {
        throw ReadOnlyCalendarException(event.calendar.calendarIdentifier)
      }
      switch scope {
      case "this":
        try self.store.remove(event, span: .thisEvent, commit: true)
      case "following":
        try self.store.remove(event, span: .futureEvents, commit: true)
      case "all":
        let first = self.firstOccurrence(externalId, calendarId: event.calendar.calendarIdentifier) ?? event
        try self.store.remove(first, span: .futureEvents, commit: true)
      default:
        throw InvalidScopeException(scope)
      }
    }.runOnQueue(queue)
  }

  private func ensureAccess() throws {
    guard EKEventStore.authorizationStatus(for: .event) == .fullAccess else {
      throw CalendarAccessException()
    }
  }

  /// First occurrence of an event. The same external identifier can exist in several calendars
  /// (Apple: imported ICS files, shared calendars); the calendar id picks the right one.
  private func firstOccurrence(_ externalId: String, calendarId: String?) -> EKEvent? {
    let events = store.calendarItems(withExternalIdentifier: externalId).compactMap { $0 as? EKEvent }
    if let calendarId, let match = events.first(where: { $0.calendar.calendarIdentifier == calendarId }) {
      return match
    }
    return events.first
  }

  /// The occurrence whose original start (occurrenceDate) is `occurrenceMs`. occurrenceDate stays the
  /// same when a single occurrence is moved, so the search window reaches well past it.
  private func findEvent(_ externalId: String, occurrenceMs: Double?, calendarId: String?) -> EKEvent? {
    guard let first = firstOccurrence(externalId, calendarId: calendarId) else {
      return nil
    }
    guard let occurrenceMs, first.hasRecurrenceRules || first.isDetached else {
      return first
    }
    let target = CalendarExtModule.date(occurrenceMs)
    let predicate = store.predicateForEvents(
      withStart: target.addingTimeInterval(-30 * dayInSeconds),
      end: target.addingTimeInterval(60 * dayInSeconds),
      calendars: [first.calendar]
    )
    return store.events(matching: predicate).first { event in
      guard event.calendarItemExternalIdentifier == externalId else {
        return false
      }
      let original: Date = event.occurrenceDate ?? event.startDate
      return abs(original.timeIntervalSince(target)) < 1
    }
  }

  private static func date(_ ms: Double) -> Date {
    Date(timeIntervalSince1970: ms / 1000)
  }

  private static func millis(_ date: Date) -> Double {
    date.timeIntervalSince1970 * 1000
  }

  private static func apply(_ fields: EventFields, to event: EKEvent) {
    apply(fields, start: date(fields.startMs), end: date(fields.endMs), to: event)
  }

  private static func apply(_ fields: EventFields, start: Date, end: Date, to event: EKEvent) {
    event.title = fields.title
    event.isAllDay = fields.allDay
    event.startDate = start
    // The app stores all-day ends as the exclusive next midnight; EventKit expects a time on the last day.
    event.endDate = fields.allDay ? end.addingTimeInterval(-1) : end
    event.location = fields.location
    event.notes = fields.notes
  }

  private static func rule(_ fields: RecurrenceFields) -> EKRecurrenceRule {
    let frequency: EKRecurrenceFrequency
    switch fields.frequency {
    case "weekly":
      frequency = .weekly
    case "monthly":
      frequency = .monthly
    case "yearly":
      frequency = .yearly
    default:
      frequency = .daily
    }
    let days = fields.weekdays.compactMap { weekday(iso: $0) }.map { EKRecurrenceDayOfWeek($0, weekNumber: 0) }
    var end: EKRecurrenceEnd?
    if let untilMs = fields.untilMs {
      end = EKRecurrenceEnd(end: date(untilMs))
    } else if let count = fields.count, count > 0 {
      end = EKRecurrenceEnd(occurrenceCount: count)
    }
    return EKRecurrenceRule(
      recurrenceWith: frequency,
      interval: max(1, fields.interval),
      daysOfTheWeek: frequency == .weekly && !days.isEmpty ? days : nil,
      daysOfTheMonth: nil,
      monthsOfTheYear: nil,
      weeksOfTheYear: nil,
      daysOfTheYear: nil,
      setPositions: nil,
      end: end
    )
  }

  private static func weekday(iso: Int) -> EKWeekday? {
    switch iso {
    case 1: return .monday
    case 2: return .tuesday
    case 3: return .wednesday
    case 4: return .thursday
    case 5: return .friday
    case 6: return .saturday
    case 7: return .sunday
    default: return nil
    }
  }

  private static func isoWeekday(_ day: EKWeekday) -> Int {
    // EKWeekday: 1 = Sunday … 7 = Saturday.
    day.rawValue == 1 ? 7 : day.rawValue - 1
  }

  /// The first recurrence rule in the shape of RecurrenceFields, or nil when it uses parts the app
  /// cannot recreate (monthly by weekday, set positions, several months …).
  private static func recurrence(_ event: EKEvent) -> [String: Any?]? {
    guard let rule = event.recurrenceRules?.first else {
      return nil
    }
    if rule.daysOfTheMonth != nil || rule.monthsOfTheYear != nil || rule.weeksOfTheYear != nil
      || rule.daysOfTheYear != nil || rule.setPositions != nil {
      return nil
    }
    let frequency: String
    switch rule.frequency {
    case .daily: frequency = "daily"
    case .weekly: frequency = "weekly"
    case .monthly: frequency = "monthly"
    case .yearly: frequency = "yearly"
    @unknown default: return nil
    }
    let days = rule.daysOfTheWeek ?? []
    if days.contains(where: { $0.weekNumber != 0 }) || (frequency != "weekly" && !days.isEmpty) {
      return nil
    }
    return [
      "frequency": frequency,
      "interval": rule.interval,
      "weekdays": days.map { isoWeekday($0.dayOfTheWeek) },
      "count": rule.recurrenceEnd.flatMap { $0.occurrenceCount > 0 ? $0.occurrenceCount : nil },
      "untilMs": rule.recurrenceEnd?.endDate.map { millis($0) }
    ]
  }

  private static func serialize(_ event: EKEvent) -> [String: Any?] {
    let start: Date = event.startDate
    let end: Date = event.endDate
    let original: Date = event.occurrenceDate ?? start
    return [
      "externalId": event.calendarItemExternalIdentifier ?? "",
      "calendarId": event.calendar?.calendarIdentifier,
      "calendarTitle": event.calendar?.title ?? "",
      "editable": event.calendar?.allowsContentModifications ?? false,
      "title": event.title ?? "",
      "startMs": millis(start),
      "endMs": millis(end),
      "allDay": event.isAllDay,
      "location": event.location,
      "notes": event.notes,
      "recurring": event.hasRecurrenceRules || event.isDetached,
      "occurrenceMs": millis(original),
      "recurrence": recurrence(event)
    ]
  }
}
