import Foundation
import SwiftUI

#if canImport(AlarmKit)
import ActivityKit
import AlarmKit

@available(iOS 26.0, *)
struct HabitAlarmInfo: AlarmMetadata {}
#endif

// Alarms that ring in Silent mode and through a Focus, as the Clock's do. Only from
// iOS 26; before that an app can't, and an alarm is a notification with a long tone.
enum HabitAlarms {
  /// Which alarm is which: "<habit>|<day>|<n>" to the id iPhone knows it by.
  private static let store = "lifesync.alarms"
  private static var ids: [String: String] {
    get { UserDefaults.standard.dictionary(forKey: store) as? [String: String] ?? [:] }
    set { UserDefaults.standard.set(newValue, forKey: store) }
  }

  static func ask() async -> Bool {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      switch AlarmManager.shared.authorizationState {
      case .authorized: return true
      case .denied: return false
      default: return (try? await AlarmManager.shared.requestAuthorization()) == .authorized
      }
    }
    #endif
    return false
  }

  @MainActor
  static func set(key: String, at: Date, title: String, sound: String, color: String) async -> Bool {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      clear(prefix: key)
      let stop = AlarmButton(text: "Stop", textColor: .white, systemImageName: "stop.fill")
      let alert = AlarmPresentation.Alert(title: LocalizedStringResource(stringLiteral: title), stopButton: stop, secondaryButton: nil, secondaryButtonBehavior: nil)
      let attributes = AlarmAttributes<HabitAlarmInfo>(presentation: AlarmPresentation(alert: alert), metadata: HabitAlarmInfo(), tintColor: tint(color))
      let tone: AlertConfiguration.AlertSound = sound == "default" ? .default : .named(sound)
      let id = UUID()
      do {
        _ = try await AlarmManager.shared.schedule(id: id, configuration: .alarm(schedule: .fixed(at), attributes: attributes, stopIntent: nil, secondaryIntent: nil, sound: tone))
        ids[key] = id.uuidString
        return true
      } catch {
        return false
      }
    }
    #endif
    return false
  }

  @MainActor
  static func clear(prefix: String) {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      var left = ids
      for (key, id) in left where key.hasPrefix(prefix) {
        if let uuid = UUID(uuidString: id) { try? AlarmManager.shared.cancel(id: uuid) }
        left[key] = nil
      }
      ids = left
    }
    #endif
  }

  private static func tint(_ hex: String) -> Color {
    var value: UInt64 = 0
    guard Scanner(string: hex.replacingOccurrences(of: "#", with: "")).scanHexInt64(&value) else { return .blue }
    return Color(red: Double((value >> 16) & 0xFF) / 255, green: Double((value >> 8) & 0xFF) / 255, blue: Double(value & 0xFF) / 255)
  }
}
