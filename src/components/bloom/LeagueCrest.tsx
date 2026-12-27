import React from "react";
import Svg, { G, Path } from "react-native-svg";

// Medal colours: highlight, shade, outline, shine. These are the tiers'
// identity, so they stay the same in every theme.
const METALS = [
	["#E0A075", "#9A5631", "#4E2715", "#FFD2A8"],
	["#E8EDF4", "#96A2B4", "#474F5E", "#FFFFFF"],
	["#FFDC7A", "#CF9019", "#6B4300", "#FFF3C4"],
	["#B8F0E4", "#4FA79B", "#1B4F4B", "#EFFFFB"],
	["#6BE59B", "#169A55", "#07472A", "#D3FFE2"],
	["#9CDCFF", "#2F86E8", "#123A85", "#EAF8FF"],
	["#D9A4FF", "#8A3BE0", "#3C1173", "#F5E3FF"],
	["#FFB067", "#F0421F", "#701008", "#FFF0C2"],
] as const;

/** A lotus medal that gains petals with every tier. */
export const LeagueCrest = React.memo(function LeagueCrest({ tier, size }: { tier: number; size: number }) {
	const t = Math.min(METALS.length - 1, Math.max(0, tier));
	const [light, shade, line, shine] = METALS[t];
	const petals: [angle: number, length: number, width: number][] = [];
	if (t >= 5) for (const a of [-100, 100, -74, 74]) petals.push([a, t === 7 ? 128 : 108, 15]);
	if (t >= 3) for (const a of [-82, 82, -58, 58]) petals.push([a, t >= 6 ? 122 : 104, 21]);
	if (t >= 1) for (const a of [-62, 62]) petals.push([a, 96 + t * 3, 25]);
	for (const a of [-36, 36]) petals.push([a, 100 + t * 4, 28]);
	if (t >= 4) for (const a of [-17, 17]) petals.push([a, 122 + t * 3, 22]);
	petals.push([0, 112 + t * 6, 32]);

	return (
		<Svg width={size} height={size * 0.8} viewBox="-135 -164 270 216">
			{petals.map(([angle, l, w], i) => (
				<G key={i} rotation={angle}>
					<Path
						d={`M0 0Q${-w} ${-l * 0.45} ${-w * 0.35} ${-l * 0.78}L0 ${-l}L${w * 0.35} ${-l * 0.78}Q${w} ${-l * 0.45} 0 0Z`}
						fill={line}
						stroke={line}
						strokeWidth={5}
						strokeLinejoin="round"
					/>
					<Path d={`M0 -8Q${-w + 7} ${-l * 0.45} ${-w * 0.3} ${-l * 0.75}L0 ${-l + 9}Z`} fill={light} />
					<Path d={`M0 -8Q${w - 7} ${-l * 0.45} ${w * 0.3} ${-l * 0.75}L0 ${-l + 9}Z`} fill={shade} />
					<Path d={`M0 ${-l * 0.25}L${-w * 0.28} ${-l * 0.55}L0 ${-l + 16}Z`} fill={shine} fillOpacity={0.75} />
				</G>
			))}
			<Path d="M-58 14L0 46L58 14L44 2L0 24L-44 2Z" fill={shade} stroke={line} strokeWidth={5} strokeLinejoin="round" />
			<Path d="M-50 13L0 40L0 29L-43 6Z" fill={light} />
			<Path d="M0 -34L20 -8L0 20L-20 -8Z" fill={shine} stroke={line} strokeWidth={5} strokeLinejoin="round" />
			<Path d="M0 -30L17 -8L0 -4Z" fill={light} />
			<Path d="M0 16L17 -8L0 -4Z" fill={shade} />
		</Svg>
	);
});
