import { PressableScale } from "@/src/components/PressableScale";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { Reading, useReadings } from "@/src/context/readStore";
import { useColors } from "@/src/context/themeContext";
import { PLACES } from "@/src/data/habitPlaces";
import { Read, READS } from "@/src/data/reads";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { mix } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { World } from "../world/World";
import { Book, pagesOf } from "./Book";

const PAPER = "#EFE6D2";
/** How each book lies on the pile: nobody stacks them straight. */
const LIE = [
	{ left: 0, right: 14 },
	{ left: 16, right: 0 },
	{ left: 6, right: 24 },
	{ left: 22, right: 8 },
	{ left: 2, right: 4 },
];

/** Read is a pile of books on a table. Pull one out. */
export function ReadScreen() {
	const theme = useColors();
	const router = useRouter();
	const { userId } = useGameProgress();
	const readings = useReadings(userId);
	const [open, setOpen] = useState<Read | null>(null);
	useFocusEffect(useCallback(() => () => setOpen(null), []));

	const begun = READS.filter((r) => readings[r.id] && !readings[r.id].finished).sort((a, b) => readings[b.id].at.localeCompare(readings[a.id].at));
	const fresh = READS.filter((r) => !readings[r.id]);
	const done = READS.filter((r) => readings[r.id]?.finished);
	const pile = [...begun, ...fresh, ...done];
	const pick = pile[0];
	const going = begun.length > 0;

	return (
		<>
			<World
				scene="bamboo"
				edge="shelf"
				height={360}
				title={going ? "Your page is waiting" : done.length === READS.length ? "You read the whole pile" : "Pull out a book"}
				subtitle={done.length ? `${done.length} of ${READS.length} read` : "One good idea in two minutes"}
				onBack={() => (router.canGoBack() ? router.back() : router.navigate("/(tabs)" as any))}
				stage={() => (
					<View style={styles.stage}>
						<PressableScale onPress={() => setOpen(pick)} pressedScale={0.96} style={styles.begin} accessibilityRole="button">
							<Ionicons name="book" size={17} color="#10152B" />
							<Text style={{ flexShrink: 1, fontSize: 16, fontWeight: "700", color: "#10152B" }} numberOfLines={1}>
								{going ? `Go on with ${pick.title}` : `Start with ${pick.title}`}
							</Text>
						</PressableScale>
					</View>
				)}
			>
				<View style={{ paddingHorizontal: 18, paddingTop: 4 }}>
					{pile.map((read, i) => (
						<Spine key={read.id} read={read} reading={readings[read.id]} lie={LIE[i % LIE.length]} onPress={() => setOpen(read)} />
					))}
				</View>
				<Text style={{ fontSize: 14, lineHeight: 21, color: theme.textSecondary, paddingHorizontal: 24, marginTop: 18 }}>
					Short reads about each book, written for LifeSync. If one stays with you, the book itself is worth your time.
				</Text>
			</World>
			{open && <Book read={open} userId={userId} onClose={() => setOpen(null)} />}
		</>
	);
}

function Spine({ read, reading, lie, onPress }: { read: Read; reading?: Reading; lie: { left: number; right: number }; onPress: () => void }) {
	const last = pagesOf(read) - 1;
	const state = reading?.finished ? "Read" : reading ? `Page ${reading.page + 1} of ${last + 1}` : "Not read yet";
	return (
		<PressableScale
			onPress={onPress}
			pressedScale={0.975}
			style={{ marginLeft: lie.left, marginRight: lie.right, marginBottom: 3 }}
			accessibilityRole="button"
			accessibilityLabel={`${read.title}, ${read.author}. ${read.line}. ${state}`}
		>
			<View style={[styles.cloth, { backgroundColor: read.cloth, borderColor: mix(read.cloth, "#000000", 0.45) }]}>
				<Image source={PLACES[read.place].day} style={styles.picture} resizeMode="cover" resizeMethod="resize" accessibilityIgnoresInvertColors />
				<View style={[styles.band, { backgroundColor: mix(read.cloth, "#FFE2A0", 0.6) }]} />
				<View style={{ flex: 1, paddingVertical: 11, paddingHorizontal: 13 }}>
					<Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
						{read.title}
					</Text>
					<Text style={styles.line} numberOfLines={2}>
						{read.line}
					</Text>
				</View>
				{reading?.finished && <Ionicons name="checkmark-circle" size={22} color="#FFFFFF" style={{ marginRight: 13 }} />}
				{reading && !reading.finished && <View style={styles.ribbon} />}
			</View>
			{/* The pages, seen from the side. */}
			<View style={[styles.pages, { borderColor: mix(read.cloth, "#000000", 0.45) }]}>
				<View style={styles.sheet} />
			</View>
		</PressableScale>
	);
}

const styles = StyleSheet.create({
	stage: { position: "absolute", left: 20, right: 20, bottom: 62, alignItems: "center" },
	begin: { flexDirection: "row", alignItems: "center", gap: 9, height: 46, paddingLeft: 17, paddingRight: 21, borderRadius: 23, backgroundColor: "#FFFFFF" },
	cloth: { flexDirection: "row", alignItems: "center", minHeight: 74, borderRadius: 9, borderWidth: 1.5, overflow: "hidden" },
	picture: { width: 78, height: "100%", backgroundColor: "#0B1026" },
	band: { width: 4, height: "100%" },
	title: { fontFamily: BLOOM_DISPLAY, fontSize: 18, lineHeight: 23, letterSpacing: -0.4, color: "#FFFFFF" },
	line: { fontSize: 14, lineHeight: 19, color: "#FFFFFF", opacity: 0.92, marginTop: 1 },
	ribbon: { width: 13, height: 40, marginRight: 16, alignSelf: "flex-start", backgroundColor: "#FFD27A", borderBottomLeftRadius: 2, borderBottomRightRadius: 9 },
	pages: { height: 9, marginLeft: 7, marginRight: 4, marginTop: -2, justifyContent: "center", backgroundColor: PAPER, borderWidth: 1.5, borderTopWidth: 0, borderBottomLeftRadius: 5, borderBottomRightRadius: 5 },
	sheet: { height: 1, backgroundColor: "#00000022" },
});
