import { useIsFocused } from "@react-navigation/native";
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { AppState, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import type { WebView as WebViewType } from "react-native-webview";
import { readPacked, readPage } from "./files";

// A native module: on a build made before it was added, importing it throws.
let WebView: typeof WebViewType | null = null;
try {
	WebView = require("react-native-webview").WebView;
} catch (e) {
	console.warn("3D view unavailable (rebuild the dev client):", e);
}

export interface Stage3DRef {
	/** Calls one of the page's functions (scripts/exercise3d/player/main.ts). */
	call: (name: string, ...args: unknown[]) => void;
}

interface Props {
	/** The call that sets the scene. Runs again whenever it changes. */
	scene: [name: string, ...args: unknown[]];
	onReady?: () => void;
	/** No WebGL, a missing file: show something else. */
	onFail?: () => void;
	onMessage?: (message: { muscle?: number; body?: string | null }) => void;
	style?: StyleProp<ViewStyle>;
}

/** The 3D page, see-through, fading in once it has something to show. */
export const Stage3D = forwardRef<Stage3DRef, Props>(function Stage3D({ scene, onReady, onFail, onMessage, style }, ref) {
	const web = useRef<WebViewType>(null);
	const [html, setHtml] = useState<string | null>(null);
	const [booted, setBooted] = useState(false);
	const focused = useIsFocused();
	const shown = useSharedValue(0);
	const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
	const wanted = JSON.stringify(scene);

	const call = useCallback((name: string, ...args: unknown[]) => {
		web.current?.injectJavaScript(`window.app&&app.${name}(${args.map((a) => JSON.stringify(a)).join(",")});true;`);
	}, []);
	useImperativeHandle(ref, () => ({ call }), [call]);

	const fail = useRef(onFail);
	fail.current = onFail;
	useEffect(() => {
		let alive = true;
		if (!WebView) {
			fail.current?.();
			return;
		}
		readPage().then(
			(text) => alive && setHtml(text),
			() => alive && fail.current?.(),
		);
		return () => {
			alive = false;
		};
	}, []);

	useEffect(() => {
		if (!booted) return;
		const [name, ...args] = JSON.parse(wanted) as [string, ...unknown[]];
		call(name, ...args);
	}, [booted, wanted, call]);

	// Nothing should keep drawing behind another screen or with the app away.
	const isBody = scene[0] === "body";
	useEffect(() => {
		if (!booted || isBody) return;
		call(focused ? "play" : "pause");
		const sub = AppState.addEventListener("change", (s) => call(s === "active" && focused ? "play" : "pause"));
		return () => sub.remove();
	}, [booted, focused, isBody, call]);

	if (!WebView || !html) return <View style={style} />;
	return (
		<Animated.View style={[style, fade]}>
			<WebView
				ref={web}
				source={{ html }}
				originWhitelist={["*"]}
				style={styles.web}
				containerStyle={styles.web}
				scrollEnabled={false}
				overScrollMode="never"
				bounces={false}
				setSupportMultipleWindows={false}
				// The page is ours and offline. It has no business opening anything.
				onShouldStartLoadWithRequest={(r) => r.url.startsWith("about:") || r.url.startsWith("data:")}
				onError={() => fail.current?.()}
				onRenderProcessGone={() => fail.current?.()}
				onContentProcessDidTerminate={() => fail.current?.()}
				onMessage={(e) => {
					const m = JSON.parse(e.nativeEvent.data);
					if (m.ready) setBooted(true);
					else if (m.need) {
						for (const key of m.need as string[]) {
							readPacked(key).then(
								(data) => call("give", key, data),
								(error) => {
									console.warn("3D file", key, error);
									call("give", key, null);
								},
							);
						}
					} else if (m.loaded) {
						shown.value = withTiming(1, { duration: 260, reduceMotion: ReduceMotion.Never });
						onReady?.();
					} else if (m.error) {
						console.warn("3D view:", m.error);
						fail.current?.();
					} else onMessage?.(m);
				}}
			/>
		</Animated.View>
	);
});

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: "transparent" } });
