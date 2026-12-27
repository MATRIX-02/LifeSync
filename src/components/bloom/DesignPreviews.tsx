import type { AppDesign } from "@/src/context/gameStore";
import { Theme, useColors } from "@/src/context/themeContext";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import React, { useMemo } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { PressableScale } from "@/src/components/PressableScale";
import { FadeOut } from "./BloomHero";
import { ART_RATIO } from "./CharacterArt";
import { LotusBloom } from "./LotusBloom";

const SAMPLE = ["#2F8FE8", "#7C5CE6", "#E0559C", "#12A37A", "#E08A1E", "#D9503F", "#4A63D8"];
const PETALS = SAMPLE.map((color, i) => ({ key: color, color, progress: i === 1 || i === 5 ? 0 : 1 }));

const OPTIONS: { id: AppDesign; name: string; text: string }[] = [
	{ id: "bloom", name: "Bloom", text: "Levels, a character and petals" },
	{ id: "classic", name: "Classic", text: "The design you know" },
];

/** Bloom and Classic side by side, drawn small in the user's own theme. */
export function DesignPreviews({
	value,
	onChange,
	height = 210,
}: {
	value: AppDesign;
	onChange: (design: AppDesign) => void;
	height?: number;
}) {
	const theme = useColors();
	const s = useMemo(() => createStyles(theme), [theme]);
	const [cardWidth, setCardWidth] = React.useState(0);

	return (
		<View style={s.row} accessibilityRole="radiogroup">
			{OPTIONS.map((o) => {
				const selected = o.id === value;
				return (
					<View key={o.id} style={{ flex: 1 }}>
						<PressableScale
							pressedScale={0.98}
							onPress={() => onChange(o.id)}
							accessibilityRole="radio"
							accessibilityState={{ checked: selected }}
							accessibilityLabel={`${o.name}. ${o.text}`}
							style={[s.card, selected && s.cardOn]}
						>
							<View
								style={[s.screen, { height }]}
								onLayout={(e) => setCardWidth(e.nativeEvent.layout.width)}
							>
								{o.id === "bloom" ? <MiniBloom width={cardWidth} height={height} theme={theme} s={s} /> : <MiniClassic height={height} s={s} theme={theme} />}
							</View>
							<Text style={s.name}>{o.name}</Text>
							<Text style={s.text}>{o.text}</Text>
						</PressableScale>
					</View>
				);
			})}
		</View>
	);
}

type S = ReturnType<typeof createStyles>;

const ROW = 25;

function MiniBloom({ width, height, theme, s }: { width: number; height: number; theme: Theme; s: S }) {
	const { character } = useGameProgress();
	if (!width) return null;
	const h = Math.round(Math.min(height * 0.53, width * 0.82));
	const art = h * 0.9;
	const rows = Array.from({ length: Math.ceil((height - h) / ROW) }, (_, i) => SAMPLE[i % SAMPLE.length]);
	return (
		<>
			<View style={{ height: h }}>
				<LotusBloom petals={PETALS} width={width} height={h} length={Math.min(h * 0.95, width * 0.68)} ground={theme.background} />
				<Image
					source={character.art[3]}
					style={{ position: "absolute", bottom: 0, left: (width - art * ART_RATIO) / 2, width: art * ART_RATIO, height: art }}
				/>
				<FadeOut color={theme.background} from={0.74} />
			</View>
			{rows.map((c, i) => (
				<View key={i} style={s.miniRow}>
					<View style={[s.miniIcon, { backgroundColor: c + "33" }]} />
					<View style={[s.miniLine, { width: 30 + ((i * 7) % 16) }]} />
					<View style={{ flex: 1 }} />
					{[0, 1, 2].map((d) => (
						<View key={d} style={[s.miniLeaf, d || i % 2 ? { backgroundColor: c } : { borderWidth: 1, borderColor: c }]} />
					))}
				</View>
			))}
		</>
	);
}

function MiniClassic({ height, s, theme }: { height: number; s: S; theme: Theme }) {
	const rows = Array.from({ length: Math.ceil((height - 28) / ROW) }, (_, i) => SAMPLE[i % SAMPLE.length]);
	return (
		<View style={{ paddingTop: 10 }}>
			<View style={[s.miniLine, { width: 58, height: 8, marginLeft: 10, marginBottom: 10, backgroundColor: theme.text }]} />
			{rows.map((c, i) => (
				<View key={i} style={s.miniRow}>
					<View style={[s.miniRing, { borderColor: c }]} />
					<View style={[s.miniLine, { width: 28 + ((i * 7) % 18), backgroundColor: c + "99" }]} />
					<View style={{ flex: 1 }} />
					{[0, 1, 2].map((d) => (
						<Text key={d} style={{ fontSize: 9, color: d ? c : theme.textMuted }}>
							{d ? "✓" : "×"}
						</Text>
					))}
				</View>
			))}
		</View>
	);
}

const createStyles = (theme: Theme) =>
	StyleSheet.create({
		row: { flexDirection: "row", gap: 12 },
		card: {
			borderRadius: 20,
			padding: 8,
			paddingBottom: 12,
			borderWidth: 2,
			borderColor: theme.border,
			backgroundColor: theme.surface,
		},
		cardOn: { borderColor: theme.primary },
		screen: { borderRadius: 13, overflow: "hidden", backgroundColor: theme.background },
		name: { fontSize: 16, fontWeight: "700", color: theme.text, marginTop: 10, marginHorizontal: 4 },
		text: { fontSize: 12, lineHeight: 16, color: theme.textSecondary, marginTop: 2, marginHorizontal: 4 },
		miniRow: {
			flexDirection: "row",
			alignItems: "center",
			gap: 5,
			height: ROW,
			marginHorizontal: 9,
			borderTopWidth: StyleSheet.hairlineWidth,
			borderTopColor: theme.border,
		},
		miniIcon: { width: 13, height: 13, borderRadius: 5 },
		miniRing: { width: 13, height: 13, borderRadius: 7, borderWidth: 2 },
		miniLine: { height: 5, borderRadius: 3, backgroundColor: theme.border },
		miniLeaf: {
			width: 11,
			height: 11,
			borderTopLeftRadius: 6,
			borderBottomRightRadius: 6,
			borderTopRightRadius: 1,
			borderBottomLeftRadius: 1,
		},
	});
