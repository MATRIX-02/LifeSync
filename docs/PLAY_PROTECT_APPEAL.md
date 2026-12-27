# Play Protect appeal

How to get Play Protect to stop flagging the sideloaded LifeSync APK.

## Before you submit

1. **Publish the privacy policy.** Turn on GitHub Pages (Settings → Pages → `main` branch, `/docs` folder). The policy will then be at `https://<user>.github.io/LifeSync/privacy-policy`. Fill in the contact email first.
2. **Build a signed release APK** with the same release key every time (`npm run release`, then the usual build). Never submit a debug build.
3. **Get the signing certificate's SHA-256:**
   ```bash
   keytool -list -v -keystore <release.keystore> -alias <alias>
   ```
4. **Check the APK's permissions** match the list below:
   ```bash
   aapt dump permissions LifeSync-vX.Y.Z.apk
   ```

## Where to submit

Search for "Play Protect appeals" (Google Help, "Submit an appeal to Play Protect"). Choose the option for a developer whose app is flagged, then attach the APK or a direct download link (the GitHub Release asset URL).

## Text to paste

**App description**

> LifeSync is a personal life tracker for Android: habits with reminders, workouts and nutrition, water and fasting timers, and personal finance (accounts, budgets, bills, savings goals, and expense splitting with friends). It is distributed directly from our GitHub Releases. Data is stored in the user's own account (Supabase, protected by row-level security). The app contains no ads and no tracking SDKs.

**Sensitive permissions**

> **READ_SMS / RECEIVE_SMS** and **Notification listener access**: used only for the optional "Detect payments" feature, which is off by default. Before Android's permission prompt, the app shows a disclosure explaining what is read, why, and what is kept, with Decline/Continue. Bank, card and UPI alerts are parsed on-device to suggest a transaction (amount, merchant, date, last 4 account digits), which the user confirms before anything is saved. Message text is not uploaded. The only exception is an optional, separately enabled AI reader that sends masked (long numbers reduced to the last 4 digits), 320-character-capped bank SMS to an AI parser. The app never sends SMS, and messages that aren't payment alerts (including OTPs) are ignored.
>
> **REQUEST_INSTALL_PACKAGES**: used only by the in-app updater, which downloads LifeSync's own signed APK from our official GitHub Releases. The download URL is validated against `https://github.com/MATRIX-02/LifeSync/releases/download/...`, and installation always goes through Android's standard install confirmation. No other packages are ever installed.
>
> **SCHEDULE_EXACT_ALARM / RECEIVE_BOOT_COMPLETED / POST_NOTIFICATIONS**: user-configured reminders for habits, bills, water, fasting and timers, restored after a reboot.

**Privacy policy URL:** `https://<user>.github.io/LifeSync/privacy-policy`

**Download / source:** `https://github.com/MATRIX-02/LifeSync/releases`

## After approval

- Keep the same signing key. A new key starts from zero trust.
- If a release adds a new sensitive permission, submit again.
