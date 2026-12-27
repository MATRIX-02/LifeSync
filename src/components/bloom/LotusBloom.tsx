import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withDelay,
	withSpring,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

export interface Petal {
	key: string;
	color: string;
	/** 0 = closed, 1 = open. A half-done habit shows a half-grown petal. */
	progress: number;
}

// Slightly under-damped: a petal overshoots a touch as it opens.
const OPEN = { damping: 15, stiffness: 170, mass: 1, reduceMotion: ReduceMotion.System };

/** The petal from the app's logo: a pointed leaf standing on its tip. */
export const petalPath = (w: number, l: number) =>
	`M${w} ${l}C${2 * w} ${l * 0.72} ${1.8 * w} ${l * 0.26} ${w} 0C${0.2 * w} ${l * 0.26} 0 ${l * 0.72} ${w} ${l}Z`;

function PetalView({
	petal,
	angle,
	length,
	halfWidth,
	x,
	y,
	delay,
	ground,
}: {
	petal: Petal;
	angle: number;
	length: number;
	halfWidth: number;
	x: number;
	y: number;
	delay: number;
	ground: string;
}) {
	const target = petal.progress <= 0 ? 0 : 0.35 + 0.65 * Math.min(1, petal.progress);
	const scale = useSharedValue(0);
	const first = React.useRef(true);
	useEffect(() => {
		// Only the first bloom is staggered; a tap responds at once.
		scale.value = first.current ? withDelay(delay, withSpring(target, OPEN)) : withSpring(target, OPEN);
		first.current = false;
	}, [target, delay, scale]);
	const fill = useAnimatedStyle(() => ({
		opacity: scale.value < 0.02 ? 0 : 1,
		transform: [{ scale: Math.max(0.01, scale.value) }],
	}));
	const outline = petalPath(halfWidth, length);

	return (
		<View
			style={{
				position: "absolute",
				left: x - halfWidth,
				top: y - length,
				width: halfWidth * 2,
				height: length,
				transform: [{ rotate: `${angle}deg` }],
				transformOrigin: "50% 100%",
			}}
		>
			<Svg width={halfWidth * 2} height={length} style={StyleSheet.absoluteFill}>
				<Path d={outline} fill={ground} />
				<Path
					d={outline}
					fill={petal.color}
					fillOpacity={0.13}
					stroke={petal.color}
					strokeOpacity={0.5}
					strokeWidth={1.5}
				/>
			</Svg>
			<Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: "50% 100%" }, fill]}>
				<Svg width={halfWidth * 2} height={length}>
					<Path d={outline} fill={petal.color} />
					<Path
						d={petalPath(halfWidth * 0.42, length * 0.92)}
						transform={`translate(${halfWidth * 0.58} ${length * 0.08})`}
						fill="#FFFFFF"
						fillOpacity={0.18}
					/>
				</Svg>
			</Animated.View>
		</View>
	);
}

/** One petal per habit, fanned out from the bottom centre like the logo. */
export function LotusBloom({
	petals,
	width,
	height,
	length,
	ground,
	delay = 0,
}: {
	petals: Petal[];
	width: number;
	height: number;
	/** Length of the centre petal. */
	length: number;
	/** The colour behind the bloom, so petals hide the ones they overlap. */
	ground: string;
	delay?: number;
}) {
	const n = petals.length;
	const step = n > 1 ? Math.min(26, 156 / (n - 1)) : 0;
	const middle = (n - 1) / 2;
	const halfWidth = length * Math.min(0.22, 0.08 + 0.95 / Math.max(n, 1));
	// Outer petals first, so the centre one sits on top.
	const order = petals
		.map((_, i) => i)
		.sort((a, b) => Math.abs(b - middle) - Math.abs(a - middle));

	return (
		<View style={{ width, height, overflow: "hidden" }} pointerEvents="none">
			{order.map((i) => {
				const angle = (i - middle) * step;
				return (
					<PetalView
						key={petals[i].key}
						petal={petals[i]}
						angle={angle}
						length={length * (1 - 0.2 * (Math.abs(angle) / 78))}
						halfWidth={halfWidth}
						x={width / 2}
						y={height}
						delay={delay + Math.abs(i - middle) * 45}
						ground={ground}
					/>
				);
			})}
		</View>
	);
}
