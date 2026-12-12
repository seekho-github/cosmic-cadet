# Turning on friends rooms (one-time, about 10 minutes, free)

The game works without any of this. Until you finish these steps the "Play with friends" box stays hidden.

1. Go to https://console.firebase.google.com and click **Add project** (name it anything; you can turn Google Analytics off).
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable.**
   (Players are never asked to sign in; this just gives each browser a private ID so the rules can protect it.)
3. **Build → Realtime Database → Create database.** Pick the region closest to your players, then start in **locked mode**.
4. In the database's **Rules** tab, paste the contents of `database.rules.json` and click **Publish**.
   Use the **Rules Playground** to try it: an authenticated write to `/rooms/ABCDE/<your uid>` should pass, and a write to someone else's uid should fail.
5. **Project settings (gear icon) → Your apps → Web (</>)** → register an app. Copy the `firebaseConfig` values.
6. Open `firebase-config.js`, replace `window.FIREBASE_CONFIG = null;` with your config (make sure it includes `databaseURL`).
7. Upload / deploy the changed files. In the Firebase console go to **Authentication → Settings → Authorized domains** and add the domain where the game is hosted (for example `seekho-github.github.io`).
8. Optional but recommended: in Google Cloud Console → APIs & Services → Credentials, restrict the browser API key to your game's website address.

Notes
- The Firebase web config is not a secret. The security comes from the rules in step 4.
- The free (Spark) plan allows 100 players connected at once and about 10 GB of downloads a month.
- Rooms disappear on their own when everyone has left. Room codes are the only "invite": anyone with a code can join, so tell kids to share them only with people they know.
