import Foundation
import Security

// Where the app leaves what the home screen widgets show. They are separate programs and
// can't read each other's files, so this is an app group, or the shared keychain when
// the app was signed without one. A sideloading tool renames both to fit the Apple ID it
// signs with; the profile inside the app says what they became.
// scripts/ios-extras.mjs puts a copy of this file in the extension.
enum SharedStore {
  private static let key = "lifesync.widgets"
  private static let usual = "group.com.matrix122001.HabitTrackerApp"

  private static let entitlements: [String: Any] = {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
      let data = try? Data(contentsOf: url),
      let start = data.range(of: Data("<?xml".utf8)),
      let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
      let plist = try? PropertyListSerialization.propertyList(from: data.subdata(in: start.lowerBound..<end.upperBound), format: nil) as? [String: Any]
    else { return [:] }
    return plist["Entitlements"] as? [String: Any] ?? [:]
  }()

  private static let defaults: UserDefaults? = {
    let named = entitlements["com.apple.security.application-groups"] as? [String] ?? []
    for group in named + [usual] where FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) != nil {
      return UserDefaults(suiteName: group)
    }
    return nil
  }()

  private static var query: [String: Any]? {
    guard let team = (entitlements["com.apple.developer.team-identifier"] as? String) else { return nil }
    return [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: key,
      kSecAttrAccount as String: "snapshot",
      kSecAttrAccessGroup as String: "\(team).lifesync.shared",
    ]
  }

  /// False when neither way is open, and the widgets can only ask to open the app.
  @discardableResult
  static func write(_ text: String) -> Bool {
    if let defaults = defaults {
      defaults.set(text, forKey: key)
      return true
    }
    guard let query = query else { return false }
    SecItemDelete(query as CFDictionary)
    var item = query
    item[kSecValueData as String] = Data(text.utf8)
    item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
    return SecItemAdd(item as CFDictionary, nil) == errSecSuccess
  }

  static func read() -> String? {
    if let defaults = defaults { return defaults.string(forKey: key) }
    guard var query = query else { return nil }
    query[kSecReturnData as String] = true
    var found: CFTypeRef?
    guard SecItemCopyMatching(query as CFDictionary, &found) == errSecSuccess, let data = found as? Data else { return nil }
    return String(data: data, encoding: .utf8)
  }
}
