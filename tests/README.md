# Checks

Run with `npm test` (Node 22.18 or later; no extra packages).

- `gating.test.mjs`: the Report screen's PDF and CSV gating. Free users can never export and see the watermarked preview instead; Pro users skip the preview; CSV is unchanged. Also checks that the export cards sit above the By person list, that the preview HTML is the real report plus the "Preview" mark, and that the preview screen has no print, share, copy or save path.
- `handoff.test.mjs`: opening the upgrade screen right after another modal closes. The next step waits for the closing modal's onDismiss, with a fallback timer so it never hangs; a presentation that never reports onShow is reset and tried once more, then given up as closed, so the upgrade screen can't stay stuck as shown. Uses a fake clock. Also checks that no screen opens the upgrade screen on a fixed timer and that the report preview, the group sheet and the upgrade screen are wired to it.
- `theme.test.mjs`: the main button's text colour is at least 4.5:1 on the accent in light and dark mode, and the button (text, spinner, check mark) uses it.
- `hints.test.mjs`: the one-line messages for buttons that can't do anything yet, and that every disabled button in the app has one.

`register.mjs` and `hooks.mjs` let Node load the app's plain `.ts` modules directly: Node strips the types, extensionless imports such as `./db` resolve to `./db.ts`, and native modules (react-native, expo-print, expo-sharing, expo-sqlite, AsyncStorage) are replaced by a stub in `stubs/` that throws if a check ever calls one. `.tsx` screens are read as text, not run.
