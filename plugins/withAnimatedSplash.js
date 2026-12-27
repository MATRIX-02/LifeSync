// Android 12+ can play an animation on its opening screen, before any of our
// code has loaded. This gives it the lotus opening from a bud. Older Android
// and iOS keep the still picture from app.json.
//
// The size matches it: the picture is 200 dp wide, the animation's canvas 288 dp.
// OpeningScreen.tsx picks up from the last frame.
const { withDangerousMod } = require("expo/config-plugins");
const { mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { center, left, right, pivotY, dy } = require("../src/constants/logoMark.json");

const BOX = (1024 * 288) / 200;
const MS = 760;

const grow = (target, property, from, to, delay = 0) => `
	<target android:name="${target}">
		<aapt:attr name="android:animation">
			<objectAnimator android:propertyName="${property}" android:valueFrom="${from}" android:valueTo="${to}" android:valueType="floatType"
				android:startOffset="${delay}" android:duration="${MS - delay}">
				<aapt:attr name="android:interpolator">
					<pathInterpolator android:pathData="M 0,0 C 0.2,0.9 0.25,1.08 0.62,1.03 C 0.8,1.0 0.9,1.0 1,1" />
				</aapt:attr>
			</objectAnimator>
		</aapt:attr>
	</target>`;
// Each property needs a target of its own, so scale and turn sit on nested groups.
const petal = (name, path, turn) => `
			<group android:name="${name}" android:pivotX="0" android:pivotY="${pivotY}" android:rotation="${turn}">
				<path android:fillColor="#FFFFFFFF" android:pathData="${path}" />
			</group>`;

const drawable = `<?xml version="1.0" encoding="utf-8"?>
<animated-vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt">
	<aapt:attr name="android:drawable">
		<vector android:width="288dp" android:height="288dp" android:viewportWidth="${BOX}" android:viewportHeight="${BOX}">
			<group android:translateX="${BOX / 2}" android:translateY="${BOX / 2 + dy}">
			<group android:name="tall" android:pivotX="0" android:pivotY="${pivotY}" android:scaleY="0.72">
			<group android:name="wide" android:pivotX="0" android:pivotY="${pivotY}" android:scaleX="0.72">${petal("left", left, 58)}${petal("right", right, -58)}
				<path android:fillColor="#FFFFFFFF" android:pathData="${center}" />
			</group>
			</group>
			</group>
		</vector>
	</aapt:attr>${grow("left", "rotation", 58, 0, 90)}${grow("right", "rotation", -58, 0, 90)}${grow("tall", "scaleY", 0.72, 1)}${grow("wide", "scaleX", 0.72, 1)}
</animated-vector>
`;

const styles = `<?xml version="1.0" encoding="utf-8"?>
<resources>
	<style name="Theme.App.SplashScreen" parent="Theme.SplashScreen">
		<item name="windowSplashScreenBackground">@color/splashscreen_background</item>
		<item name="windowSplashScreenAnimatedIcon">@drawable/opening_lotus</item>
		<item name="windowSplashScreenAnimationDuration">${MS}</item>
		<item name="postSplashScreenTheme">@style/AppTheme</item>
		<item name="android:windowSplashScreenBehavior">icon_preferred</item>
	</style>
</resources>
`;

module.exports = (config) =>
	withDangerousMod(config, [
		"android",
		(c) => {
			const res = join(c.modRequest.platformProjectRoot, "app/src/main/res");
			for (const [folder, file, text] of [
				["drawable", "opening_lotus.xml", drawable],
				["values-v31", "opening.xml", styles],
			]) {
				mkdirSync(join(res, folder), { recursive: true });
				writeFileSync(join(res, folder, file), text);
			}
			return c;
		},
	]);
