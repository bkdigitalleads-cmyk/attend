# How the store screenshots were made

Scripts kept so the set can be redone for a later version. None of this ships in the app.

1. App screens: the web export of the real 1.0.10 components (a scratch copy of the repo with native modules mocked, the same harness used for docs/design/first-run-1.0.10). Its db.ts is an in-memory stand-in seeded with the code in `store-seed.ts.txt` (pasted into the copy's db.ts) when `window.__STORE` is set. `capture.js` drives it in Chromium (Playwright) at 440 x 956 pt, 3x, dark mode, Pro, clock fixed at Wed Dec 16 2026 9:41, and writes `raw/*.png`.
2. Report PDF: `pdfhtml.mjs` runs the app's own `buildReportHtml` (src/report.ts) on the same sample data (run with the repo's `tests/register.mjs` loader; set HARNESS and REPO). Since build 14, `wkprint.py` prints it with WebKitGTK (the WebKit print engine) at 792 x 612 pt with 36 pt margins, the way expo-print prints on iOS: `xvfb-run -a python3 wkprint.py report.html report.pdf 36` (needs python3-gi, gir1.2-webkit2-4.1 and xvfb). `pdf.js` is the earlier Chromium print, which uses the CSS @page margin instead. `pdftoppm -r 300` gives `raw/pdfpage-1.png` and `-2.png`.
3. `render.js` lays each raw screen into `compose.html` (headline, phone frame, status bar) and writes 1320 x 2868 and 1290 x 2796 PNGs. `contact.py` makes contact-sheet.png.
