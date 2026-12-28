# LifeSync Privacy Policy

_Last updated: 27 December 2026_

LifeSync is a personal habit, workout, nutrition and money tracker for Android. This policy explains what the app collects, why, where it goes and how to delete it.

## Summary

- Your data is used only to run the app for you. It is never sold, never used for advertising and never shared with data brokers.
- Payment detection from SMS and notifications is **off by default**. Messages are checked on your phone, and message text is not uploaded unless you turn on the optional AI reader.
- You can delete your cloud data from inside the app at any time.

## What we collect

**Account.** Your email address and name, plus your Google account's basic profile if you sign in with Google. These are used to sign you in and sync your data.

**What you enter.** Habits and check-ins, quiet sittings, reading progress, quests and your chosen character, workouts, nutrition, water and fasting logs, accounts, transactions, budgets, bills, savings goals, debts, and Split Wise groups and expenses. This is stored in your LifeSync account so it syncs between devices and survives reinstalling.

**Split Wise.** Names, amounts and notes you add to a shared group are visible to the other members of that group.

**Weekly leagues (optional).** If you join a league, the other people in your group (up to 29) see the league name you choose, your character, your tier and your points. They can't see your email, habits, workouts or money. Your phone's time zone is saved so days are counted correctly. You can leave at any time, which removes you from the group straight away.

**Settings and preferences**, such as theme, reminder times and notification sounds. Most of these stay on your device.

## Payment detection (optional): SMS and notification access

When you turn on **Detect payments** and grant access:

- **Notification access** lets LifeSync read notifications as they arrive, to spot payment alerts from banks, card issuers and UPI apps.
- **SMS access** lets LifeSync read inbox SMS from the last 48 hours and new SMS as they arrive, to catch payment alerts you missed.

How it's handled:

- Messages are checked **on your phone**. Anything that isn't a payment alert is ignored. A short log of recently seen alerts is kept **on the device only**, so you can troubleshoot detection.
- For a payment alert, LifeSync pulls out the amount, merchant, date and last 4 account digits, then asks you to confirm. **Only transactions you choose to add** are saved to your LifeSync account. The original message text is not uploaded.
- **Optional AI reader (off by default):** if you switch it on, bank SMS the app couldn't read itself are sent to an AI service (Groq) to extract the same fields. Long numbers are masked to the last 4 digits first, and each message is cut to 320 characters.
- You can turn detection off, or revoke either permission in Android settings, at any time.

## AI insights (optional)

If you use AI insights, summaries of the relevant data (for example habit completion or spending totals for the period you choose) are sent to an AI provider to generate the analysis. This goes to Groq through our server, or to Google Gemini if you added your own Gemini API key. We don't send your email or name.

## Service providers

| Provider | Purpose |
|---|---|
| Supabase | Sign-in and cloud database |
| Google Sign-In | Optional sign-in |
| Groq / Google Gemini | Optional AI insights and AI SMS reader |
| Razorpay / PhonePe | Processing Premium payments. We never see or store your card or UPI details |
| Expo (EAS Update) | Delivering app updates |
| GitHub | Checking for and downloading new versions of the app |

## Permissions

| Permission | Why |
|---|---|
| Notifications, exact alarms, run at startup | Habit, bill, water, fasting and timer reminders, including after a restart |
| Read / receive SMS | Optional payment detection (see above) |
| Notification access | Optional payment detection (see above) |
| Install packages | Installing LifeSync updates that you choose to download from our official GitHub releases |
| Vibrate | Reminder and timer alerts |

## Security

Data is sent over HTTPS. Database access is protected by row-level security, so each account can only read its own rows (and groups it belongs to). Leagues share only the details listed above.

## Keeping and deleting your data

Data is kept until you delete it. In the app, **Settings → Delete all cloud data** erases everything stored in your account. To delete the account itself, contact us at the address below and we'll do it within 30 days. Uninstalling the app removes everything stored on the device.

## Children

LifeSync is not directed at children under 13.

## Changes

If this policy changes, we'll update the date above and mention it in the release notes.

## Contact

Email: mayanksingh122001@gmail.com
