import ActivityKit
import ExpoModulesCore
import WidgetKit

struct DayCardRecord: Record {
  @Field var day: String = ""
  @Field var done: Int = 0
  @Field var total: Int = 0
  @Field var habitId: String = ""
  @Field var target: Int = 1
  @Field var name: String = ""
  @Field var time: String = ""
  @Field var note: String = ""
  @Field var color: String = ""
  @Field var picture: String = ""
  /// When the day is over (ms): from then on the card says so.
  @Field var until: Double = 0
}

public class LifeSyncDayModule: Module {
  // DayPress.swift leaves each press under a key of its own and waits until it's gone.
  private static let prefix = "lifesync.day.press."
  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("LifeSyncDay")

    Events("onPress")

    OnCreate {
      self.observer = NotificationCenter.default.addObserver(
        forName: Notification.Name("lifesync.day.press"), object: nil, queue: nil
      ) { [weak self] _ in
        self?.sendEvent("onPress", [:])
      }
    }

    OnDestroy {
      if let observer = self.observer {
        NotificationCenter.default.removeObserver(observer)
      }
    }

    // Off when the phone is too old, or Live Activities are switched off for LifeSync.
    Function("isAllowed") { () -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      return ActivityAuthorizationInfo().areActivitiesEnabled
    }

    Function("isShown") { () -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      return Activity<DayAttributes>.activities.contains { $0.activityState == .active || $0.activityState == .stale }
    }

    // `fresh` puts up a new one, which iPhone only allows while the app is open.
    AsyncFunction("show") { (card: DayCardRecord, fresh: Bool) async throws -> Void in
      guard #available(iOS 16.2, *) else { return }
      let state = DayAttributes.ContentState(
        day: card.day, done: card.done, total: card.total, habitId: card.habitId, target: card.target,
        name: card.name, time: card.time, note: card.note, color: card.color, picture: card.picture
      )
      // Beside the camera a workout or a fast goes first.
      let content = ActivityContent(state: state, staleDate: Date(timeIntervalSince1970: card.until / 1000), relevanceScore: -1)
      if fresh {
        for old in Activity<DayAttributes>.activities {
          await old.end(nil, dismissalPolicy: .immediate)
        }
        _ = try Activity.request(attributes: DayAttributes(), content: content, pushType: nil)
      } else {
        for shown in Activity<DayAttributes>.activities {
          await shown.update(content)
        }
      }
    }

    AsyncFunction("hide") { () async -> Void in
      guard #available(iOS 16.2, *) else { return }
      for shown in Activity<DayAttributes>.activities {
        await shown.end(nil, dismissalPolicy: .immediate)
      }
    }

    // What the home screen widgets show. False: this install can't share with them.
    Function("setWidgets") { (snapshot: String) -> Bool in
      let saved = SharedStore.write(snapshot)
      WidgetCenter.shared.reloadAllTimelines()
      return saved
    }

    // Alarms that ring in Silent mode (iOS 26). Asks the first time.
    AsyncFunction("canRing") { () async -> Bool in
      await HabitAlarms.ask()
    }

    AsyncFunction("setAlarm") { (key: String, at: Double, title: String, sound: String, color: String) async -> Bool in
      await HabitAlarms.set(key: key, at: Date(timeIntervalSince1970: at / 1000), title: title, sound: sound, color: color)
    }

    AsyncFunction("clearAlarms") { (prefix: String) async -> Void in
      await HabitAlarms.clear(prefix: prefix)
    }

    // Each press is handed out once.
    Function("takePresses") { () -> [[String: Any]] in
      let store = UserDefaults.standard
      var presses: [[String: Any]] = []
      for (key, value) in store.dictionaryRepresentation() where key.hasPrefix(LifeSyncDayModule.prefix) {
        guard var press = value as? [String: Any], press["taken"] == nil else { continue }
        press["id"] = String(key.dropFirst(LifeSyncDayModule.prefix.count))
        presses.append(press)
        press["taken"] = true
        store.set(press, forKey: key)
      }
      return presses
    }

    Function("answered") { (id: String) in
      UserDefaults.standard.removeObject(forKey: LifeSyncDayModule.prefix + id)
    }
  }
}
