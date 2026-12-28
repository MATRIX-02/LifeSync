import AppIntents
import Foundation
import SwiftUI
import WidgetKit

// The home screen widgets: Today and Money. scripts/ios-extras.mjs puts this file in the
// extension. The app writes what they show (SharedStore, saveIphoneWidgets).

private struct HomeHabit: Codable, Identifiable {
  var id: String
  var name: String
  var color: String
  var done: Int
  var target: Int
  var open: Bool { done >= target }
}

private struct HomeMoney: Codable {
  var month: String
  var currency: String
  var spent: Double
  var income: Double
  var today: Double
}

private struct HomeSnapshot: Codable {
  var date: String
  var signedIn: Bool
  var habits: [HomeHabit]
  var ahead: [String: [HomeHabit]]?
  var money: HomeMoney?
  var colors: [String: String]
}

private struct HomeEntry: TimelineEntry {
  var date: Date
  var day: String
  var snapshot: HomeSnapshot?

  /// Yesterday's ticks don't count for today.
  var habits: [HomeHabit] {
    guard let snapshot else { return [] }
    if snapshot.date == day { return snapshot.habits }
    return snapshot.ahead?[day] ?? snapshot.habits.map { habit in
      var fresh = habit
      fresh.done = 0
      return fresh
    }
  }

  func color(_ name: String, _ usual: String) -> Color { Color(homeHex: snapshot?.colors[name] ?? usual) }
  var ground: Color { color("bg", "#0B1026") }
  var ink: Color { color("text", "#FFFFFF") }
  var muted: Color { color("muted", "#A3B1CC") }
  var primary: Color { color("primary", "#F4A9BA") }
}

extension Color {
  fileprivate init(homeHex: String) {
    var value: UInt64 = 0
    Scanner(string: homeHex.replacingOccurrences(of: "#", with: "")).scanHexInt64(&value)
    self.init(red: Double((value >> 16) & 0xFF) / 255, green: Double((value >> 8) & 0xFF) / 255, blue: Double(value & 0xFF) / 255)
  }
}

private func dayKey(_ date: Date) -> String {
  let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
  return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
}

private struct HomeProvider: TimelineProvider {
  private func entry(_ date: Date) -> HomeEntry {
    let snapshot = SharedStore.read().flatMap { try? JSONDecoder().decode(HomeSnapshot.self, from: Data($0.utf8)) }
    return HomeEntry(date: date, day: dayKey(date), snapshot: snapshot)
  }

  func placeholder(in context: Context) -> HomeEntry { sample }
  func getSnapshot(in context: Context, completion: @escaping (HomeEntry) -> Void) {
    completion(context.isPreview ? sample : entry(Date()))
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<HomeEntry>) -> Void) {
    let now = Date()
    let midnight = Calendar.current.startOfDay(for: now).addingTimeInterval(26 * 3600)
    let tomorrow = Calendar.current.startOfDay(for: midnight)
    completion(Timeline(entries: [entry(now), entry(tomorrow)], policy: .after(tomorrow.addingTimeInterval(3600))))
  }

  private var sample: HomeEntry {
    let names = [("Read", "#F5B95C"), ("Walk", "#7CC7F2"), ("Drink water", "#5FB4F4"), ("Stretch", "#F4A9BA"), ("Sleep early", "#A78BFA")]
    let habits = names.enumerated().map { HomeHabit(id: "\($0.offset)", name: $0.element.0, color: $0.element.1, done: $0.offset < 2 ? 1 : 0, target: 1) }
    let money = HomeMoney(month: "This month", currency: "₹", spent: 12400, income: 30000, today: 320)
    let now = Date()
    return HomeEntry(date: now, day: dayKey(now), snapshot: HomeSnapshot(date: dayKey(now), signedIn: true, habits: habits, ahead: nil, money: money, colors: [:]))
  }
}

extension View {
  @ViewBuilder fileprivate func ground(_ color: Color) -> some View {
    if #available(iOS 17.0, *) {
      containerBackground(for: .widget) { color }
    } else {
      padding(16).frame(maxWidth: .infinity, maxHeight: .infinity).background(color)
    }
  }
}

private func homeFont(_ size: CGFloat) -> Font { .system(size: size, weight: .heavy).width(.expanded) }

/// One petal per habit, in its colour, open when it's done.
private struct HomeLotus: View {
  let habits: [HomeHabit]

  var body: some View {
    GeometryReader { room in
      let count = max(habits.count, 1)
      let long = min(room.size.height * 0.94, room.size.width * 0.5)
      let wide = min(long * 0.44, long * 2.6 / CGFloat(count))
      ZStack(alignment: .bottom) {
        ForEach(Array(habits.enumerated()), id: \.offset) { index, habit in
          let share = count == 1 ? 0.5 : Double(index) / Double(count - 1)
          HomePetal()
            .fill(Color(homeHex: habit.color).opacity(habit.open ? 1 : 0.24))
            .frame(width: wide, height: long)
            .rotationEffect(.degrees(-76 + 152 * share), anchor: .bottom)
        }
      }
      .frame(width: room.size.width, height: room.size.height, alignment: .bottom)
    }
    .accessibilityHidden(true)
  }
}

private struct HomePetal: Shape {
  func path(in rect: CGRect) -> Path {
    var path = Path()
    path.move(to: CGPoint(x: rect.midX, y: rect.maxY))
    path.addCurve(
      to: CGPoint(x: rect.midX, y: rect.minY),
      control1: CGPoint(x: rect.maxX + rect.width * 0.16, y: rect.minY + rect.height * 0.72),
      control2: CGPoint(x: rect.maxX, y: rect.minY + rect.height * 0.26))
    path.addCurve(
      to: CGPoint(x: rect.midX, y: rect.maxY),
      control1: CGPoint(x: rect.minX, y: rect.minY + rect.height * 0.26),
      control2: CGPoint(x: rect.minX - rect.width * 0.16, y: rect.minY + rect.height * 0.72))
    return path
  }
}

private struct OpenApp: View {
  let entry: HomeEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 3) {
      Spacer(minLength: 0)
      Text(entry.snapshot == nil ? "Open LifeSync" : "Sign in").font(homeFont(17)).foregroundStyle(entry.ink)
      Text("Then it shows here").font(.system(size: 13)).foregroundStyle(entry.muted)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}

private struct TodayView: View {
  @Environment(\.widgetFamily) private var family
  let entry: HomeEntry

  var body: some View {
    let habits = entry.habits
    let left = habits.filter { !$0.open }
    Group {
      if entry.snapshot?.signedIn != true {
        OpenApp(entry: entry)
      } else if family == .systemSmall {
        VStack(alignment: .leading, spacing: 2) {
          HomeLotus(habits: habits)
          Text(title(habits, left)).font(homeFont(20)).foregroundStyle(entry.ink).lineLimit(1).minimumScaleFactor(0.7)
          Text(left.first.map { "Next: \($0.name)" } ?? "See you tomorrow").font(.system(size: 13)).foregroundStyle(entry.muted).lineLimit(1)
        }
      } else {
        let rows = family == .systemLarge ? 7 : 3
        VStack(alignment: .leading, spacing: family == .systemLarge ? 9 : 7) {
          HStack(alignment: .bottom) {
            VStack(alignment: .leading, spacing: 1) {
              Text(title(habits, left)).font(homeFont(20)).foregroundStyle(entry.ink).lineLimit(1).minimumScaleFactor(0.7)
              Text("\(habits.count - left.count) of \(habits.count) done").font(.system(size: 13)).foregroundStyle(entry.muted)
            }
            Spacer(minLength: 8)
            HomeLotus(habits: habits).frame(width: 84, height: 40)
          }
          ForEach(Array((left + habits.filter { $0.open }).prefix(rows))) { habit in
            HabitLine(habit: habit, entry: entry)
          }
          Spacer(minLength: 0)
        }
      }
    }
    .widgetURL(URL(string: "lifesync:///"))
    .ground(entry.ground)
  }

  private func title(_ habits: [HomeHabit], _ left: [HomeHabit]) -> String {
    habits.isEmpty ? "Nothing today" : left.isEmpty ? "All done" : "\(left.count) to go"
  }
}

private struct HabitLine: View {
  let habit: HomeHabit
  let entry: HomeEntry

  var body: some View {
    HStack(spacing: 8) {
      Text(habit.name).font(.system(size: 15, weight: .semibold)).foregroundStyle(habit.open ? entry.muted : entry.ink).lineLimit(1)
      Spacer(minLength: 4)
      if habit.target > 1 {
        Text("\(habit.done)/\(habit.target)").font(.system(size: 12)).foregroundStyle(entry.muted)
      }
      // The same press as on the Today card: iPhone runs it inside the app.
      if #available(iOS 17.0, *), !habit.open {
        Button(intent: DayPress(action: "day_done", habitId: habit.id, target: habit.target, day: entry.day)) { mark }
          .buttonStyle(.plain)
          .accessibilityLabel(habit.target > 1 ? "Add one: \(habit.name)" : "Mark as done: \(habit.name)")
      } else {
        mark.accessibilityLabel(habit.open ? "Done" : "Not done")
      }
    }
    .frame(height: 24)
  }

  private var mark: some View {
    let color = Color(homeHex: habit.color)
    return ZStack {
      Circle().fill(color.opacity(habit.open ? 1 : 0.2))
      Circle().strokeBorder(color, lineWidth: 2)
      if habit.open { Image(systemName: "checkmark").font(.system(size: 11, weight: .bold)).foregroundStyle(entry.ground) }
    }
    .frame(width: 24, height: 24)
    .contentShape(Rectangle())
  }
}

private struct MoneyView: View {
  @Environment(\.widgetFamily) private var family
  let entry: HomeEntry

  var body: some View {
    Group {
      if let money = entry.snapshot?.money, entry.snapshot?.signedIn == true {
        // Written on another day: nothing has been spent today yet, as far as is known.
        let sameDay = entry.snapshot?.date == entry.day
        let sameMonth = entry.snapshot?.date.prefix(7) == entry.day.prefix(7)
        let spent = sameMonth ? money.spent : 0
        let income = sameMonth ? money.income : 0
        VStack(alignment: .leading, spacing: 2) {
          Text("Spent this month").font(.system(size: 13, weight: .medium)).foregroundStyle(entry.muted)
          amount(money, spent, 26)
          Spacer(minLength: 0)
          HStack(alignment: .bottom, spacing: 20) {
            part("Today", money, sameDay ? money.today : 0)
            if family != .systemSmall {
              part("Earned", money, income)
              part("Left over", money, income - spent)
            }
          }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      } else {
        OpenApp(entry: entry)
      }
    }
    .widgetURL(URL(string: "lifesync://finance"))
    .ground(entry.ground)
  }

  private func amount(_ money: HomeMoney, _ value: Double, _ size: CGFloat) -> some View {
    let number = abs(value).formatted(.number.precision(.fractionLength(0)))
    return Text("\(value < 0 ? "−" : "")\(money.currency)\(number)")
      .font(homeFont(size)).foregroundStyle(entry.ink).lineLimit(1).minimumScaleFactor(0.55).privacySensitive()
  }

  private func part(_ label: String, _ money: HomeMoney, _ value: Double) -> some View {
    VStack(alignment: .leading, spacing: 1) {
      Text(label).font(.system(size: 12)).foregroundStyle(entry.muted)
      amount(money, value, 15)
    }
  }
}

struct TodayHomeWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "LifeSyncToday", provider: HomeProvider()) { TodayView(entry: $0) }
      .configurationDisplayName("Today")
      .description("Your habits, to tick off from the home screen.")
      .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
  }
}

struct MoneyHomeWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "LifeSyncMoney", provider: HomeProvider()) { MoneyView(entry: $0) }
      .configurationDisplayName("Money")
      .description("What you've spent this month and today.")
      .supportedFamilies([.systemSmall, .systemMedium])
  }
}
