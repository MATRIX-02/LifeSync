// Which painting a habit gets on the day's scroll. Its name decides, then its
// icon; anything else gets a view of the valley.
import type { Habit } from "@/src/types";

const art = (day: number, moon: number) => ({ day, moon });
export const PLACES = {
	jars: art(require("@/assets/places/jars.webp"), require("@/assets/places/jars-moon.webp")),
	bottles: art(require("@/assets/places/bottles.webp"), require("@/assets/places/bottles-moon.webp")),
	mortar: art(require("@/assets/places/mortar.webp"), require("@/assets/places/mortar-moon.webp")),
	drawers: art(require("@/assets/places/drawers.webp"), require("@/assets/places/drawers-moon.webp")),
	vials: art(require("@/assets/places/vials.webp"), require("@/assets/places/vials-moon.webp")),
	oil: art(require("@/assets/places/oil.webp"), require("@/assets/places/oil-moon.webp")),
	glass: art(require("@/assets/places/glass.webp"), require("@/assets/places/glass-moon.webp")),
	path: art(require("@/assets/places/path.webp"), require("@/assets/places/path-moon.webp")),
	road: art(require("@/assets/places/road.webp"), require("@/assets/places/road-moon.webp")),
	weights: art(require("@/assets/places/weights.webp"), require("@/assets/places/weights-moon.webp")),
	mat: art(require("@/assets/places/mat.webp"), require("@/assets/places/mat-moon.webp")),
	books: art(require("@/assets/places/books.webp"), require("@/assets/places/books-moon.webp")),
	desk: art(require("@/assets/places/desk.webp"), require("@/assets/places/desk-moon.webp")),
	laptop: art(require("@/assets/places/laptop.webp"), require("@/assets/places/laptop-moon.webp")),
	futon: art(require("@/assets/places/futon.webp"), require("@/assets/places/futon-moon.webp")),
	alarm: art(require("@/assets/places/alarm.webp"), require("@/assets/places/alarm-moon.webp")),
	zen: art(require("@/assets/places/zen.webp"), require("@/assets/places/zen-moon.webp")),
	meal: art(require("@/assets/places/meal.webp"), require("@/assets/places/meal-moon.webp")),
	fruit: art(require("@/assets/places/fruit.webp"), require("@/assets/places/fruit-moon.webp")),
	bath: art(require("@/assets/places/bath.webp"), require("@/assets/places/bath-moon.webp")),
	mirror: art(require("@/assets/places/mirror.webp"), require("@/assets/places/mirror-moon.webp")),
	broom: art(require("@/assets/places/broom.webp"), require("@/assets/places/broom-moon.webp")),
	bench: art(require("@/assets/places/bench.webp"), require("@/assets/places/bench-moon.webp")),
	coins: art(require("@/assets/places/coins.webp"), require("@/assets/places/coins-moon.webp")),
	tea: art(require("@/assets/places/tea.webp"), require("@/assets/places/tea-moon.webp")),
	guitar: art(require("@/assets/places/guitar.webp"), require("@/assets/places/guitar-moon.webp")),
	plants: art(require("@/assets/places/plants.webp"), require("@/assets/places/plants-moon.webp")),
	meadow: art(require("@/assets/places/meadow.webp"), require("@/assets/places/meadow-moon.webp")),
	bridge: art(require("@/assets/places/bridge.webp"), require("@/assets/places/bridge-moon.webp")),
	lanterns: art(require("@/assets/places/lanterns.webp"), require("@/assets/places/lanterns-moon.webp")),
	boat: art(require("@/assets/places/boat.webp"), require("@/assets/places/boat-moon.webp")),
	tree: art(require("@/assets/places/tree.webp"), require("@/assets/places/tree-moon.webp")),
	cards: art(require("@/assets/places/cards.webp"), require("@/assets/places/cards-moon.webp")),
};
export type PlaceId = keyof typeof PLACES;

const MEDICINE: PlaceId[] = ["bottles", "jars", "mortar", "vials", "drawers", "oil"];
const VALLEY: PlaceId[] = ["bridge", "tree", "boat", "lanterns", "meadow", "bench"];

/** First match wins, so the narrow ones come first. */
const BY_NAME: [RegExp, PlaceId[]][] = [
	[/minoxidil|hair|skin|sunscreen|\bspf\b|serum|moistur|face|shav|groom|beard/i, ["mirror", "bath"]],
	[/fish oil|omega|\bd3\b|vitamin d|cod liver/i, ["oil", ...MEDICINE]],
	[/creatine|pre.?workout|gym|weights?\b|lift|strength|push.?ups?|pull.?ups?|squat|plank|workout|exercise|\babs\b/i, ["weights", "mat"]],
	[/\bvit|b12|\bpill|tablet|capsule|medic|supplement|dose|syrup|zinc|iron|magnes|ashwa|collagen|probiotic|antibiotic|inhaler|insulin|\w{4,}(ine|ide|cillin|statin|pril|zole|mab|pam|xone|olol|artan)\b(?<!medicine|routine|caffeine|online|discipline|outside|inside|guide)/i, MEDICINE],
	[/water|hydrat|\bdrink\b/i, ["glass", "tea"]],
	[/walk|steps|stroll|hike/i, ["path", "bridge"]],
	[/\brun|jog|cardio|cycl|bike|sprint|swim/i, ["road", "path"]],
	[/stretch|yoga|mobility|posture|physio/i, ["mat", "zen"]],
	[/meditat|breath|mindful|calm|pray|namaz|puja|gratitude|dhyan/i, ["zen", "lanterns", "boat"]],
	[/read|book|pages/i, ["books", "cards"]],
	[/journal|write|writing|diary|plan|three things|to.?do|letter/i, ["desk", "books"]],
	[/study|revis|exam|learn|language|class|homework|flash/i, ["cards", "desk"]],
	[/code|coding|work|project|email|laptop|deep/i, ["laptop", "desk"]],
	[/sleep|bed\b|lights out|nap/i, ["futon", "lanterns"]],
	[/wake|alarm|early|morning/i, ["alarm", "meadow"]],
	[/fruit|vegetable|salad|protein/i, ["fruit", "meal"]],
	[/eat|meal|breakfast|lunch|dinner|cook|sugar|junk|snack|calorie|fast/i, ["meal", "fruit"]],
	[/shower|bath|brush|teeth|floss|wash/i, ["bath", "mirror"]],
	[/clean|tidy|laundry|dishes|declutter|chore/i, ["broom", "plants"]],
	[/phone|screen|social|scroll|instagram|youtube|smok|alcohol|quit|\bno\b/i, ["bench", "tree", "meadow"]],
	[/money|spend|budget|save|expense|invest/i, ["coins"]],
	[/call|friend|family|mom|dad|parents|kind|tea|coffee/i, ["tea", "bridge"]],
	[/guitar|piano|music|sing|draw|paint|craft|art\b/i, ["guitar", "desk"]],
	[/plant|garden|pet|dog/i, ["plants", "meadow"]],
	[/sun|daylight|outside|outdoor|fresh air|nature/i, ["meadow", "bench"]],
];
const BY_ICON: [RegExp, PlaceId[]][] = [
	[/medkit|medical|bandage|flask|heart|pulse/, MEDICINE],
	[/water/, ["glass"]],
	[/barbell|fitness/, ["weights", "mat"]],
	[/walk|footsteps/, ["path", "road"]],
	[/bicycle/, ["road"]],
	[/book|library|school/, ["books", "cards"]],
	[/pencil|create|list|document/, ["desk"]],
	[/laptop|code|desktop|briefcase/, ["laptop"]],
	[/moon|bed/, ["futon", "lanterns"]],
	[/alarm/, ["alarm"]],
	[/sunny/, ["meadow", "alarm"]],
	[/restaurant|nutrition|fast-food|pizza/, ["meal", "fruit"]],
	[/cafe|people|call|chat/, ["tea"]],
	[/wallet|cash|card/, ["coins"]],
	[/musical|brush|color/, ["guitar"]],
	[/leaf|flower|paw/, ["plants", "meadow"]],
	[/home/, ["broom"]],
	[/phone|hand/, ["bench"]],
];

/** A painting for each habit. Two habits share one only when their kind has run out. */
export function placesFor(habits: Habit[]): Map<string, PlaceId> {
	const used = new Map<PlaceId, number>();
	const out = new Map<string, PlaceId>();
	for (const h of habits) {
		const kind = BY_NAME.find(([re]) => re.test(h.name))?.[1] ?? BY_ICON.find(([re]) => re.test(h.icon ?? ""))?.[1] ?? VALLEY;
		const count = (p: PlaceId) => used.get(p) ?? 0;
		const free = [...kind, ...VALLEY].find((p) => !count(p));
		const pick = free ?? kind.reduce((a, b) => (count(b) < count(a) ? b : a));
		used.set(pick, count(pick) + 1);
		out.set(h.id, pick);
	}
	return out;
}
