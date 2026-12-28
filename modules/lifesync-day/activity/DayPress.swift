import AppIntents
import Foundation

// A button on the card. iPhone runs this inside the app, starting it unseen when it's
// closed, so the press takes the same way as one in the app: LifeSyncDayModule hands it
// to JavaScript (listenForDayPresses). It is compiled into the app and into the
// extension, by plugins/withDayActivity.js; iPhone doesn't find it in a pod.
@available(iOS 17.0, *)
struct DayPress: LiveActivityIntent {
  static var title: LocalizedStringResource = "Answer the Today card"
  static var isDiscoverable: Bool = false

  @Parameter(title: "Action") var action: String
  @Parameter(title: "Habit") var habitId: String
  @Parameter(title: "Target") var target: Int
  @Parameter(title: "Day") var day: String

  init() {}

  init(action: String, habitId: String, target: Int, day: String) {
    self.action = action
    self.habitId = habitId
    self.target = target
    self.day = day
  }

  func perform() async throws -> some IntentResult {
    let store = UserDefaults.standard
    let key = "lifesync.day.press." + UUID().uuidString
    let press: [String: Any] = ["action": action, "habitId": habitId, "target": target, "day": day]
    store.set(press, forKey: key)
    NotificationCenter.default.post(name: Notification.Name("lifesync.day.press"), object: nil)
    // The app is put to sleep as soon as this returns, so wait for it to finish saving.
    for _ in 0..<100 {
      if store.object(forKey: key) == nil { break }
      try await Task.sleep(nanoseconds: 200_000_000)
    }
    return .result()
  }
}
