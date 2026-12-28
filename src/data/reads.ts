// Short reads about well-known books. Every word here is written for LifeSync:
// what a book is about in our own words, never its text and never another app's.
import type { PlaceId } from "@/src/data/habitPlaces";
import type { HabitPreset } from "@/src/data/habitPresets";

export interface Read {
	id: string;
	title: string;
	author: string;
	/** The one idea, shown on the pile. */
	line: string;
	/** The colour of its cloth. White words must be readable on it. */
	cloth: string;
	place: PlaceId;
	pages: { head: string; text: string }[];
	/** What to do with it: becomes a habit on the last page. */
	plant: HabitPreset;
}

const plant = (id: string, name: string, time: string, icon: string, why: string, question: string): HabitPreset => ({
	id: `read-${id}`,
	name,
	time,
	icon: `${icon}-outline`,
	why,
	question,
});

export const READS: Read[] = [
	{
		id: "atomic-habits",
		title: "Atomic Habits",
		author: "James Clear",
		line: "Small things, repeated, decide where you end up",
		cloth: "#8A4B1F",
		place: "path",
		pages: [
			{ head: "Tiny is enough", text: "Get one percent better each day for a year and, by his sum, you end up about thirty-seven times better. Real life isn't that tidy, but the direction holds: small gains add up like interest. So do small slips, and neither shows on the day itself." },
			{ head: "Look at the system", text: "Two people can want the same thing and only one gets there. The goal wasn't the difference; what they did on an ordinary Tuesday was. Spend less time on the target and more on the routine that leads to it." },
			{ head: "Be someone, then do it", text: "\"I'm trying to run\" is fragile. \"I'm a runner\" is not. Each time you act like the person you want to be, you cast a small vote for it. You don't need every vote, only most of them." },
			{ head: "Four levers", text: "A habit is easier to keep when you can see it, when you want it, when it's simple, and when it feels good straight away. To drop a bad one, turn each lever round: hide it, make it dull, make it a hassle, make it cost something." },
			{ head: "The two-minute door", text: "Shrink the start until it takes two minutes. Not \"read every night\" but \"read one page\". It feels too small to matter, and that's the point: first you become someone who shows up. You can't improve a habit that doesn't exist yet." },
		],
		plant: plant("atomic-habits", "Two minutes of the new thing", "08:00", "footsteps", "Starting is the habit. The rest follows.", "Did you do your two minutes?"),
	},
	{
		id: "tiny-habits",
		title: "Tiny Habits",
		author: "BJ Fogg",
		line: "Hook something small onto an old habit",
		cloth: "#2F6B4F",
		place: "plants",
		pages: [
			{ head: "Don't count on wanting to", text: "Motivation comes and goes like weather. A plan that only works on a good day isn't much of a plan. Make the action so easy that you can do it on your worst day too." },
			{ head: "Three things at once", text: "Something gets done when three things meet: you want it enough, you find it easy enough, and something prompts you at that moment. When a habit fails, don't blame yourself. Check the prompt first, then make it easier. Wanting it more comes last." },
			{ head: "After I...", text: "The best reminder is something you already do without thinking. After I pour my coffee, I take my vitamins. After I sit on the bed, I put my phone in the drawer. The old habit carries the new one." },
			{ head: "Celebrate on the spot", text: "Feeling good right after is what makes a habit stick. A smile, a quiet \"yes\", a fist in the air: silly is fine. It must come straight away, not at the end of the month." },
			{ head: "Let it grow by itself", text: "His best-known example is flossing a single tooth. Nobody stops at one for long, but one is all you promise. Anything more is a bonus, and on the day it stays at one, you still kept your word." },
		],
		plant: plant("tiny-habits", "One push-up after brushing", "07:30", "barbell", "So small that no day is too bad for it.", "Did you do your one push-up?"),
	},
	{
		id: "deep-work",
		title: "Deep Work",
		author: "Cal Newport",
		line: "An hour of real attention beats a day of half of it",
		cloth: "#1F4E79",
		place: "laptop",
		pages: [
			{ head: "Two kinds of work", text: "Some work needs all of your mind: writing, solving, learning something hard. Some doesn't: email, forms, quick replies. The second kind fills the day by itself. The first kind only happens if you protect it." },
			{ head: "Attention sticks", text: "When you switch tasks, part of your mind stays behind with the last one. The researcher Sophie Leroy named it attention residue. A quick look at messages costs far more than the seconds it takes, which is why a day full of small checks feels busy and ends empty." },
			{ head: "Give it a place and an hour", text: "Waiting for a free moment doesn't work. Choose the time, the place and how long, and decide beforehand what happens to your phone. The fewer choices left at the start, the more likely you begin." },
			{ head: "Practise being bored", text: "If you reach for a screen in every queue, your mind forgets how to stay with one thing. Leave some gaps empty. Concentration is trained in dull moments as much as at the desk." },
			{ head: "Close the day", text: "End work with a small ritual: note what's unfinished, decide when you'll do it, and stop. A mind that trusts the list lets go of it, and rests properly." },
		],
		plant: plant("deep-work", "One hour, phone in another room", "10:00", "laptop", "One thing at a time, for one hour.", "Did you work an hour without your phone?"),
	},
	{
		id: "four-thousand-weeks",
		title: "Four Thousand Weeks",
		author: "Oliver Burkeman",
		line: "You won't get everything done, and that's a relief",
		cloth: "#5B3A73",
		place: "lanterns",
		pages: [
			{ head: "The number", text: "Someone who lives to eighty gets about four thousand weeks. It sounds shockingly few. The book asks you to look at that number calmly, and to stop planning as if it were endless." },
			{ head: "Faster doesn't empty the list", text: "Answer email quickly and you get more email. He calls it the efficiency trap: the more you can handle, the more arrives. The way out isn't a better system. It's accepting that some things won't be done." },
			{ head: "Choosing means losing", text: "Every yes is a no to something else you could have loved. That isn't a mistake in your planning. It's what makes a choice worth anything." },
			{ head: "Pay yourself first", text: "It's advice about saving, borrowed for time: take your share before anyone else does. Spend a little of today on what matters most, before the urgent things arrive. If you wait until the decks are clear, you'll wait for good." },
			{ head: "Do something for nothing", text: "Not every hour has to improve you. A walk, a song played badly, an hour with a friend: things done only for themselves are not wasted time. They may be the point." },
		],
		plant: plant("four-thousand-weeks", "What matters most, first", "08:30", "bulb", "Before the urgent things arrive.", "Did you start with what matters most?"),
	},
	{
		id: "flow",
		title: "Flow",
		author: "Mihaly Csikszentmihalyi",
		line: "We're happiest when something takes all of us",
		cloth: "#1E6A73",
		place: "guitar",
		pages: [
			{ head: "When time disappears", text: "Climbers, surgeons and chess players describe the same feeling: completely inside what they're doing, no thought of themselves, hours gone in minutes. The author called it flow, and spent decades studying it." },
			{ head: "Between bored and worried", text: "Too easy and you drift. Too hard and you panic. Flow sits on the narrow path between, where the task asks slightly more than you're used to giving. As you get better, the path moves, so the challenge has to grow." },
			{ head: "Know if it's working", text: "It helps to have a clear aim and to see at once how you're doing. A musician hears the wrong note. If your work doesn't tell you, build a way to find out sooner." },
			{ head: "Rest isn't the same as joy", text: "He had people note how they felt at random moments of the day. They were in flow far more often at work than in their free time, and yet at work they wished they were somewhere else. Free time needs a little challenge too, or it just leaks away." },
			{ head: "Nearly anything will do", text: "Cooking, washing up, walking to work: set a small challenge in it and pay full attention. It's less about what you do than about how much of you is there." },
		],
		plant: plant("flow", "Half an hour of something hard and fun", "19:00", "musical-notes", "Hard enough to need all of you.", "Did you lose yourself in something today?"),
	},
	{
		id: "essentialism",
		title: "Essentialism",
		author: "Greg McKeown",
		line: "Do less, and do it properly",
		cloth: "#7A3140",
		place: "zen",
		pages: [
			{ head: "A little in every direction", text: "Say yes to everything and you move a small step in twenty directions. Put the same effort into one and you get somewhere. Less isn't lazy. It's how anything big gets finished." },
			{ head: "If it isn't a clear yes", text: "Give the choice a score out of a hundred on the one thing that matters most to you. Anything under ninety counts as a zero. It sounds harsh, but the seventies and eighties are exactly what crowds out the great ones." },
			{ head: "If you don't choose", text: "Leave your priorities open and other people will fill them in for you, usually with theirs. Deciding what matters is a job. Nobody else will do it for you." },
			{ head: "A kind no", text: "You can turn down the request without turning down the person. Be quick, be warm, and don't invent excuses. A moment of awkwardness is cheaper than weeks of regret." },
			{ head: "Leave room", text: "Things nearly always take longer than you think. His rule is to add half again to your first guess. Space in the day isn't waste. It's what lets you do the important part without rushing." },
		],
		plant: plant("essentialism", "Name today's one thing", "07:45", "sparkles", "One thing that would make today a good day.", "Did you choose your one thing?"),
	},
	{
		id: "meditations",
		title: "Meditations",
		author: "Marcus Aurelius",
		line: "An emperor's notes to himself on staying decent",
		cloth: "#6B4A2B",
		place: "desk",
		pages: [
			{ head: "Never meant for us", text: "Marcus Aurelius ruled Rome nearly two thousand years ago and wrote these notes for nobody but himself. They're reminders, often the same ones again and again. Even an emperor had to keep telling himself." },
			{ head: "What's yours to steer", text: "You don't control what happens or what people say. You do control how you judge it and what you do next. Much of what hurts, he tells himself, is the opinion we add on top. Take that away and the complaint goes with it." },
			{ head: "Expect difficult people", text: "In the morning he reminds himself that he'll meet rude, ungrateful and selfish people today. Not to be bitter, but so it's no surprise. They're part of the same family as him, and he can still work with them." },
			{ head: "The obstacle joins in", text: "When something blocks your way, the block becomes the thing to work with. A delay is practice in patience, an insult is practice in calm. Nothing can stop you from acting well." },
			{ head: "It's short", text: "He keeps reminding himself that death is near, and never uses it as a reason to give up. It makes the day clearer: be good now, while you still can, and do what's in front of you honestly and kindly." },
		],
		plant: plant("meditations", "Three lines to myself", "21:30", "pencil", "What went well, what didn't, what to do next.", "Did you write your three lines?"),
	},
	{
		id: "enchiridion",
		title: "The Enchiridion",
		author: "Epictetus",
		line: "Some things are up to you. Start there",
		cloth: "#3D5A3A",
		place: "tree",
		pages: [
			{ head: "Born a slave", text: "Epictetus was enslaved before he became a teacher, and he wrote nothing down himself. A student, Arrian, collected his advice into this small handbook. It was made to be carried and used." },
			{ head: "Two baskets", text: "Your opinions, your wishes and your actions are up to you. Your body, your property and your reputation are not. Put your effort in the first basket and you become hard to upset. Put it in the second and you'll be at the mercy of others." },
			{ head: "It's the story, not the thing", text: "Events don't disturb us by themselves; what we tell ourselves about them does. When something stings, stop for a moment before you believe the first story that comes." },
			{ head: "Like a guest at dinner", text: "Life is like a meal where dishes are passed round. When one reaches you, take a polite share. When it moves on, let it. When it hasn't come yet, don't stretch across the table." },
			{ head: "Show it, don't say it", text: "Don't explain your principles over dinner. Eat the way a person should eat. If you've really understood something, people will see it in what you do." },
		],
		plant: plant("enchiridion", "Pause before I answer", "09:00", "leaf", "One breath between what happens and what I do.", "Did you pause before reacting today?"),
	},
	{
		id: "shortness-of-life",
		title: "On the Shortness of Life",
		author: "Seneca",
		line: "Life is long enough if you know how to use it",
		cloth: "#8A3B2A",
		place: "boat",
		pages: [
			{ head: "Not short, but wasted", text: "People complain that life is too brief. Seneca disagrees: we're given plenty, and then we let it run through our fingers. A small fortune lasts with a careful owner, and so does time." },
			{ head: "Guarding the wrong thing", text: "We protect our money and our land, and argue over a strip of either. Yet we hand out our hours to anyone who asks. Time is the one thing it's right to be stingy with." },
			{ head: "\"When I retire\"", text: "He is hard on people who plan to start living at fifty or sixty. Who promised them that long? And aren't they ashamed to keep only the leftovers of life for themselves? Putting life off is the surest way to lose it." },
			{ head: "Busy isn't alive", text: "Someone can be old and still not have lived long, only existed long. A ship thrown about by a storm hasn't had a great voyage. It has only been tossed around." },
			{ head: "Borrow other lives", text: "Reading lets you spend an evening with the wisest people who ever lived, and they're never too busy for you. In that way you add their years to your own." },
		],
		plant: plant("shortness-of-life", "Ten pages of a good book", "21:00", "book", "An evening with someone wise.", "Did you read ten pages?"),
	},
	{
		id: "mans-search",
		title: "Man's Search for Meaning",
		author: "Viktor Frankl",
		line: "A reason to live carries you through almost anything",
		cloth: "#3B4C63",
		place: "bridge",
		pages: [
			{ head: "Where it comes from", text: "Viktor Frankl was a psychiatrist in Vienna. He survived several concentration camps; his wife, his parents and his brother did not. The first half of the book is what he saw there, and what it did to people's minds." },
			{ head: "The last freedom", text: "He noticed that even when everything was taken, some people still shared their bread or comforted others. How you meet what happens to you, he concluded, can't be taken away. He doesn't say it's easy." },
			{ head: "Someone or something waiting", text: "Having something ahead helped: a person to see again, a piece of work to finish. He held on to thoughts of his wife, and to a manuscript he had lost and meant to write again." },
			{ head: "Three places to find it", text: "Meaning, he says, comes from what you make or do, from whom you love and what moves you, and from how you carry suffering you can't avoid. If you can avoid it, you should. Pain isn't needed." },
			{ head: "Turn the question round", text: "Stop asking what you want from life and ask what life is asking of you, today, in this situation. The answer is different for everyone, and it's given by what you do." },
		],
		plant: plant("mans-search", "One thing for someone else", "17:00", "heart", "Something that helps one person today.", "Did you do something for someone?"),
	},
	{
		id: "mindset",
		title: "Mindset",
		author: "Carol Dweck",
		line: "\"I can't do this\" is missing the word yet",
		cloth: "#2C5F8A",
		place: "cards",
		pages: [
			{ head: "Two beliefs", text: "Some people believe ability is something you're born with: you have it or you don't. Others believe it can be developed. Psychologist Carol Dweck calls these a fixed and a growth mindset, and most of us carry some of each." },
			{ head: "What a mistake means", text: "If ability is fixed, every mistake is a verdict, so you avoid hard things. If it can grow, a mistake is information. It still hurts, but there's something to do about it." },
			{ head: "Praise what they did", text: "Telling a child they're clever can make them careful not to look otherwise. Speak about what they tried, how they went about it and what they learned. The same goes for how you talk to yourself." },
			{ head: "Effort isn't everything", text: "Praising effort alone misses the point, and Dweck has said so herself. Growth also means changing your approach and asking for help when you're stuck. It doesn't promise that anyone can do anything." },
			{ head: "Hear the voice", text: "Notice when the fixed voice speaks up, often at the start of something difficult or beside someone better. You don't have to silence it. Answer it, then take the next step." },
		],
		plant: plant("mindset", "Practise what I'm bad at", "18:00", "school", "Ten minutes on the hard part, not the easy one.", "Did you practise something difficult?"),
	},
	{
		id: "psychology-of-money",
		title: "The Psychology of Money",
		author: "Morgan Housel",
		line: "Doing well with money is mostly about behaviour",
		cloth: "#4A5A1F",
		place: "coins",
		pages: [
			{ head: "Nobody's crazy", text: "Someone who grew up with rising prices sees money differently from someone who didn't. Each makes choices that fit what they've lived through. Before judging how a person spends, remember you haven't lived their life." },
			{ head: "Wealth is what you don't see", text: "The car and the watch show money that's been spent. Wealth is the part that wasn't: choices kept for later. That's why it's so hard to learn from the outside." },
			{ head: "Time does the heavy lifting", text: "Growth feeds on itself, and it needs years more than brilliance. Good results kept up for a very long time beat great results that can't last. So the skill that matters most is staying in." },
			{ head: "Know what enough is", text: "If the finish line moves each time you reach it, no amount will do. Decide what's enough, and never risk what you need for something you only want." },
			{ head: "The best thing it buys", text: "Money's highest return is control over your own days: being able to choose what you do, when, and with whom. Savings without a goal still buy that. This is an idea to think about, not advice on what to invest in." },
		],
		plant: plant("psychology-of-money", "Note what I spent today", "21:15", "document-text", "Seeing it is half of it.", "Did you note today's spending?"),
	},
];

export const readById = (id?: string | null) => READS.find((r) => r.id === id);
