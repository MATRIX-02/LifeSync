import ActivityKit
import Foundation

// What the app tells the card. plugins/withDayActivity.js puts a copy of this file in
// the extension that draws it, so both always read the same thing.
@available(iOS 16.2, *)
struct DayAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    /// The day it stands for (YYYY-MM-DD): a press on yesterday's card counts for nothing.
    var day: String
    var done: Int
    var total: Int
    /// Empty when everything is done.
    var habitId: String
    var target: Int
    var name: String
    var time: String
    var note: String
    var color: String
    /// A picture in assets/liveActivity.
    var picture: String
  }
}
