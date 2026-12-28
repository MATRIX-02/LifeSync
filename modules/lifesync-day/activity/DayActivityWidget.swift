import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

// The Today card on the lock screen and beside the camera. The same card as on Android
// (DayCard.kt): one habit, and two buttons that say what they do.

private let night = Color(hex: "#0B1026")
private let mist = Color(hex: "#C9CEDF")

private func display(_ size: CGFloat) -> Font {
  .system(size: size, weight: .heavy).width(.expanded)
}

private func ink(on hex: String) -> Color {
  var value: UInt64 = 0
  Scanner(string: hex.replacingOccurrences(of: "#", with: "")).scanHexInt64(&value)
  let red = Double((value >> 16) & 0xFF)
  let green = Double((value >> 8) & 0xFF)
  let blue = Double(value & 0xFF)
  return 0.299 * red + 0.587 * green + 0.114 * blue > 140 ? night : .white
}

private typealias Day = DayAttributes.ContentState

extension DayAttributes.ContentState {
  fileprivate var finished: Bool { habitId.isEmpty }
  fileprivate var said: String { finished ? "All \(total) done today" : "\(done) of \(total) done" }
}

struct DayActivityWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: DayAttributes.self) { context in
      DayCard(day: context.state, over: context.isStale)
        .activityBackgroundTint(night)
        .activitySystemActionForegroundColor(.white)
        .widgetURL(URL(string: "lifesync:///"))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          DayPicture(day: context.state, size: 44)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text("\(context.state.done)/\(context.state.total)")
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(mist)
            .padding(.trailing, 4)
        }
        DynamicIslandExpandedRegion(.center) {
          DayWords(day: context.state, over: context.isStale, size: 16)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        DynamicIslandExpandedRegion(.bottom) {
          if !context.isStale {
            DayButtons(day: context.state)
          }
        }
      } compactLeading: {
        Image("lotus").resizable().scaledToFit().frame(width: 20, height: 20)
          .accessibilityLabel("LifeSync")
      } compactTrailing: {
        Text("\(context.state.done)/\(context.state.total)")
          .font(.system(size: 13, weight: .semibold))
          .accessibilityLabel(context.state.said)
      } minimal: {
        Image("lotus").resizable().scaledToFit().frame(width: 18, height: 18)
          .accessibilityLabel(context.state.said)
      }
      .widgetURL(URL(string: "lifesync:///"))
      .keylineTint(Color(hex: "#F4A9BA"))
    }
  }
}

// iPhone cuts off whatever is taller than 160 points; with the buttons this is about 152.
private struct DayCard: View {
  let day: Day
  let over: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack {
        Text("Today").foregroundStyle(mist)
        Spacer()
        Text("\(day.done) of \(day.total) done").foregroundStyle(.white)
      }
      .font(.system(size: 13, weight: .medium))
      .frame(height: 16)

      HStack(spacing: day.total > 20 ? 1 : 3) {
        ForEach(0..<max(1, day.total), id: \.self) { index in
          Capsule().fill(.white.opacity(index < day.done ? 1 : 0.25))
        }
      }
      .frame(height: 4)
      .padding(.top, 5)
      .accessibilityHidden(true)

      HStack(spacing: 11) {
        if !day.finished && !over {
          DayPicture(day: day, size: 48)
        }
        DayWords(day: day, over: over, size: 19)
      }
      .padding(.top, 9)

      if !over {
        DayButtons(day: day).padding(.top, 8)
      }
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
  }
}

private struct DayWords: View {
  let day: Day
  let over: Bool
  let size: CGFloat

  var body: some View {
    VStack(alignment: .leading, spacing: 1) {
      if over {
        Text("A new day").font(display(size)).foregroundStyle(.white)
        Text("Open LifeSync to see it").foregroundStyle(mist)
      } else if day.finished {
        Text(day.said).font(display(size)).foregroundStyle(.white)
        Text(day.note).foregroundStyle(mist)
      } else {
        Text(day.time.isEmpty ? "Next" : "Next, \(day.time)").foregroundStyle(mist)
        Text(day.name).font(display(size)).foregroundStyle(.white)
        Text(day.note).foregroundStyle(mist)
      }
    }
    .font(.system(size: 12, weight: .medium))
    .lineLimit(1)
    .minimumScaleFactor(0.72)
  }
}

private struct DayPicture: View {
  let day: Day
  let size: CGFloat

  var body: some View {
    Group {
      if day.finished || day.picture.isEmpty {
        Image("lotus").resizable().scaledToFit().padding(size * 0.12)
      } else {
        Image(day.picture).resizable().scaledToFill()
      }
    }
    .frame(width: size, height: size)
    .clipShape(RoundedRectangle(cornerRadius: size * 0.2, style: .continuous))
    .accessibilityHidden(true)
  }
}

private struct DayButtons: View {
  let day: Day

  var body: some View {
    // Before iOS 17 a card can't have buttons: a tap opens the app.
    if #available(iOS 17.0, *), !day.finished {
      let label = day.target > 1 ? "Add one" : "Mark as done"
      HStack(spacing: 8) {
        Button(intent: DayPress(action: "day_done", habitId: day.habitId, target: day.target, day: day.day)) {
          HStack(spacing: 6) {
            Image(systemName: "checkmark").font(.system(size: 13, weight: .bold))
            Text(label).font(display(13))
          }
          .lineLimit(1)
          .minimumScaleFactor(0.8)
          .foregroundStyle(ink(on: day.color))
          .frame(maxWidth: .infinity)
          .frame(height: 34)
          .background(Color(hex: day.color), in: Capsule())
        }
        .accessibilityLabel("\(label): \(day.name)")

        Button(intent: DayPress(action: "day_next", habitId: day.habitId, target: day.target, day: day.day)) {
          Text("Skip for now")
            .font(.system(size: 13, weight: .medium))
            .lineLimit(1)
            .foregroundStyle(.white)
            .frame(width: 118, height: 34)
            .background(.white.opacity(0.15), in: Capsule())
        }
        .accessibilityLabel("Skip \(day.name) for now")
      }
      .buttonStyle(.plain)
    }
  }
}
