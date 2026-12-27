// Ready-made habits, written for LifeSync. Icons are the habit form's own
// (HABIT_ICONS), so a preset can be edited like any other habit.
import type { Frequency } from "@/src/utils/frequency";

export interface HabitPreset {
	id: string;
	name: string;
	/** Why it's worth doing, in one line. Saved as the description. */
	why: string;
	question: string;
	icon: string;
	/** Reminder, and where it sits on the day's path. */
	time: string;
	/** Weekdays, 0 = Sunday. Left out = every day. */
	days?: number[];
	/** Reminder times when it's done several times a day. */
	times?: string[];
}

export interface PresetGroup {
	id: string;
	name: string;
	color: string;
	icon: string;
	items: HabitPreset[];
}

const p = (
	id: string,
	name: string,
	time: string,
	icon: string,
	why: string,
	question: string,
	more: Partial<HabitPreset> = {},
): HabitPreset => ({ id, name, time, icon: `${icon}-outline`, why, question, ...more });

const WORKDAYS = [1, 2, 3, 4, 5];

export const PRESET_GROUPS: PresetGroup[] = [
	{
		id: "morning",
		name: "Morning",
		color: "#F59E0B",
		icon: "sunny",
		items: [
			p("wake", "Up with the first alarm", "06:30", "alarm", "One decision less before the day starts.", "Did you get up with the first alarm?"),
			p("bed", "Make the bed", "06:40", "bed", "A finished job in the first two minutes.", "Did you make your bed?"),
			p("light", "Ten minutes of daylight", "07:00", "sunny", "Morning light helps you sleep at night.", "Did you get outside this morning?"),
			p("nophone", "No phone for 30 minutes", "06:45", "hand-left", "Start with your own thoughts, not other people's.", "Did you leave your phone alone this morning?"),
			p("plan", "Pick today's three things", "08:00", "list", "Three is enough to call it a good day.", "Did you choose your three things?"),
			p("cold", "Cold finish to the shower", "07:15", "water", "Thirty seconds, and you're awake.", "Did you end your shower cold?"),
		],
	},
	{
		id: "body",
		name: "Body",
		color: "#EF4444",
		icon: "barbell",
		items: [
			p("walk", "Walk 8,000 steps", "18:00", "footsteps", "The easiest training there is.", "Did you reach 8,000 steps?"),
			p("strength", "Strength training", "18:30", "barbell", "Three sessions a week is plenty to get stronger.", "Did you train today?", { days: [1, 3, 5] }),
			p("stretch", "Stretch for 10 minutes", "21:00", "body", "Undo a day of sitting.", "Did you stretch?"),
			p("pushups", "Push-ups", "07:30", "fitness", "A few every day beats many now and then.", "Did you do your push-ups?"),
			p("run", "Go for a run", "06:45", "walk", "Slow enough to talk is the right pace.", "Did you run today?", { days: [2, 4, 6] }),
			p("cycle", "Ride a bike", "17:30", "bicycle", "Kind to the knees, good for the heart.", "Did you ride today?", { days: [0, 3] }),
			p("standup", "Stand up every hour", "10:00", "time", "Short breaks keep your back happy.", "Did you get up and move?", { days: WORKDAYS, times: ["10:00", "12:00", "15:00", "17:00"] }),
		],
	},
	{
		id: "food",
		name: "Food and water",
		color: "#10B981",
		icon: "nutrition",
		items: [
			p("water", "Drink a glass of water", "08:00", "water", "Six a day, spread out.", "Did you drink a glass?", { times: ["08:00", "10:30", "13:00", "15:30", "18:00", "20:00"] }),
			p("veg", "Two handfuls of vegetables", "13:00", "nutrition", "Add something good before cutting anything out.", "Did you eat your vegetables?"),
			p("cook", "Cook at home", "19:00", "restaurant", "Cheaper, and you know what's in it.", "Did you cook today?"),
			p("protein", "Protein with breakfast", "08:15", "cafe", "Keeps you full until lunch.", "Did you have protein this morning?"),
			p("sugar", "No sugary drinks", "12:00", "beer", "The quickest sugar to give up.", "Did you skip sugary drinks?"),
			p("late", "Kitchen closed at 9 pm", "21:00", "moon", "A calmer stomach, better sleep.", "Did you stop eating by nine?"),
		],
	},
	{
		id: "mind",
		name: "Mind",
		color: "#8B5CF6",
		icon: "flower",
		items: [
			p("breathe", "Five minutes of breathing", "07:20", "leaf", "Slow breaths tell the body it's safe.", "Did you take five minutes to breathe?"),
			p("journal", "Write one page", "21:30", "pencil", "Get it out of your head and onto paper.", "Did you write today?"),
			p("thanks", "Three good things", "22:00", "heart", "Small ones count most.", "Did you note three good things?"),
			p("read", "Read 10 pages", "21:15", "book", "About fifteen books a year.", "Did you read ten pages?"),
			p("quiet", "Twenty minutes offline", "17:00", "cloud", "Nothing to answer, nothing to scroll.", "Did you take time offline?"),
		],
	},
	{
		id: "work",
		name: "Work and study",
		color: "#3B82F6",
		icon: "laptop",
		items: [
			p("deep", "One hour of deep work", "09:30", "laptop", "Hardest thing first, notifications off.", "Did you get one focused hour?", { days: WORKDAYS }),
			p("language", "Practise a language", "19:30", "language", "Ten minutes daily beats a class you skip.", "Did you practise today?"),
			p("learn", "Study for 30 minutes", "20:00", "school", "Little and often is what sticks.", "Did you study today?"),
			p("inbox", "Empty the inbox once", "16:30", "document-text", "Once a day, not all day.", "Did you clear your inbox?", { days: WORKDAYS }),
			p("make", "Make something", "20:30", "brush", "Draw, code, write, build. Unfinished is fine.", "Did you make something today?"),
			p("shutdown", "Close the work day", "18:00", "checkbox", "Write tomorrow's first step, then stop.", "Did you close your work day?", { days: WORKDAYS }),
		],
	},
	{
		id: "money",
		name: "Money",
		color: "#14B8A6",
		icon: "wallet",
		items: [
			p("spend", "Write down what you spent", "21:00", "wallet", "You can't steer what you don't see.", "Did you log today's spending?"),
			p("nospend", "A no-spend day", "09:00", "cash", "Twice a week adds up quickly.", "Did you get through the day without spending?", { days: [2, 4] }),
			p("save", "Move money to savings", "10:00", "trending-up", "Save first, spend what's left.", "Did you move money to savings?", { days: [6] }),
			p("review", "Weekly money check", "11:00", "card", "Ten minutes, once a week, no surprises.", "Did you look over your week?", { days: [0] }),
		],
	},
	{
		id: "home",
		name: "Home and people",
		color: "#EC4899",
		icon: "home",
		items: [
			p("tidy", "Tidy for ten minutes", "19:45", "home", "Set a timer and stop when it rings.", "Did you tidy up?"),
			p("call", "Call someone you love", "18:30", "call", "It takes five minutes and lasts all day.", "Did you call someone?", { days: [0, 3] }),
			p("kind", "One kind thing", "12:30", "gift", "A message counts.", "Did you do something kind?"),
			p("pet", "Time with your pet", "17:45", "paw", "They noticed you were busy.", "Did you spend time with your pet?"),
			p("plants", "Water the plants", "09:00", "flower", "Twice a week is enough for most.", "Did you water the plants?", { days: [1, 5] }),
		],
	},
	{
		id: "night",
		name: "Evening and sleep",
		color: "#6366F1",
		icon: "moon",
		items: [
			p("screens", "Screens off by 10 pm", "22:00", "moon", "The one change that helps sleep most.", "Did you put screens away by ten?"),
			p("sleep", "In bed by 11 pm", "22:45", "bed", "Same time every night, weekends too.", "Were you in bed by eleven?"),
			p("skin", "Wash your face", "22:15", "rose", "Two minutes, every night.", "Did you wash your face?"),
			p("ready", "Set out tomorrow's clothes", "21:45", "checkbox", "A gift to tomorrow's you.", "Is tomorrow ready?"),
			p("coffee", "No coffee after 2 pm", "14:00", "cafe", "It's still working at bedtime.", "Did you skip the afternoon coffee?"),
		],
	},
	{
		id: "quit",
		name: "Let go of",
		color: "#64748B",
		icon: "leaf",
		items: [
			p("smoke", "A day without smoking", "09:00", "cloud", "Every clear day counts, even after a bad one.", "Did you stay smoke-free?"),
			p("alcohol", "A day without alcohol", "19:00", "beer", "Better sleep from the first night.", "Did you skip alcohol?"),
			p("scroll", "Under an hour of social media", "20:00", "chatbubble", "Take back a few hours a week.", "Did you stay under an hour?"),
			p("junk", "No fast food", "13:30", "fast-food", "Most of the win is in the weekdays.", "Did you skip fast food?", { days: WORKDAYS }),
		],
	},
];

export interface PresetPath {
	id: string;
	name: string;
	/** What it feels like at the end, not what it is. */
	promise: string;
	scene: "dawn" | "day" | "dusk" | "night" | "hall" | "pond" | "summit";
	presets: string[];
}

/** Small sets that belong together. */
export const PRESET_PATHS: PresetPath[] = [
	{ id: "calm", name: "Calm mornings", promise: "Start the day before it starts you", scene: "dawn", presets: ["wake", "nophone", "light", "plan"] },
	{ id: "strong", name: "Getting stronger", promise: "Three sessions a week, and the rest that makes them work", scene: "hall", presets: ["strength", "walk", "protein", "sleep"] },
	{ id: "rest", name: "Real sleep", promise: "Wake up without needing the second alarm", scene: "night", presets: ["coffee", "screens", "ready", "sleep"] },
	{ id: "order", name: "Money in order", promise: "Know what's left without opening the bank app", scene: "pond", presets: ["spend", "nospend", "save", "review"] },
	{ id: "focus", name: "Deep focus", promise: "One good hour, protected", scene: "summit", presets: ["plan", "deep", "quiet", "shutdown"] },
];

export const presetById = (id: string) => {
	for (const group of PRESET_GROUPS) {
		const preset = group.items.find((i) => i.id === id);
		if (preset) return { preset, group };
	}
	return null;
};

export const presetFrequency = (preset: HabitPreset): Frequency => ({
	schedule: preset.days ? { kind: "weekdays", days: preset.days } : { kind: "daily" },
	perDay: preset.times ? { target: preset.times.length, times: preset.times } : { target: 1 },
});
