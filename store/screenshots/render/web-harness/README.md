# Web harness: the real screens in a browser

Used for the 1.0.12 iPad check (docs/design/1.0.12-ipad). It runs the app's own components as a web page with the native modules stood in, so a screen can be rendered at any window size. Nothing here ships in the app. The files end in .txt so the type check and the bundler leave them alone.

To rebuild it in a scratch copy of the repo (not in the repo itself):

1. Copy the repo, then `npm ci` and `npm install react-dom@19.2.3 react-native-web@~0.21.0 @expo/metro-runtime@~57.0.9 sql.js` (the versions are from `expo/bundledNativeModules.json`; `npx expo install` needs a host the work container cannot reach).
2. `metro.config.js.txt` goes to the copy's root as `metro.config.js`. `sqlite.ts.txt`, `rnpurchases.ts.txt`, `proxy.js.txt` and `webview.tsx.txt` go to `mocks/` without the `.txt`.
3. Copy `node_modules/sql.js/dist/sql-wasm.js` and `sql-wasm.wasm` to `public/`.
4. In the copy's `src/purchases.ts`, drop `|| Platform.OS !== 'ios'` from `initPurchases` so the stand-in store is used. In `app.json` add `"web": { "bundler": "metro", "output": "single" }`.
5. `npx expo export --platform web --output-dir dist`, copy `public/*` into `dist`, and serve `dist` on port 8125.
6. `NPMG=$(npm root -g) node shoot.js <tag> [sizes]` (Playwright with the installed Chrome) writes one PNG per screen and size.

What it is and is not:

- The database is the real `src/db.ts` on SQLite compiled to wasm, seeded with the store screenshot data when `window.__STORE` is set.
- Prices are the live ones (Yearly $29.99, Weekly $4.99 with 3 days free, Lifetime $59.99). `window.__PRO` sets Pro.
- A browser shows every Modal full window. It does not show how iOS presents a form sheet or a page sheet on an iPad, rotation, the keyboard or the share sheet. Those need a real iPad.
- Text is forced to Inter, which runs a little wider than Apple's system font.
