// Renders the six store images at 1320x2868 and 1290x2796 into the given folder.
const { chromium } = require('playwright');
const OUT = process.argv[2];
const SIZES = [[1320, 2868], [1290, 2796]];
const NAMES = ['', '01-roll-call', '02-report-pdf', '03-groups', '04-paste-roster', '05-totals-csv', '06-private'];
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of SIZES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    for (let n = 1; n <= 6; n++) {
      await p.goto(`file://${__dirname}/compose.html?n=${n}&w=${w}&h=${h}&raw=file://${__dirname}/raw`);
      await p.waitForFunction(() => document.title === 'ready');
      await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
      await p.waitForTimeout(200);
      console.log(w + 'x' + h, n, await p.evaluate(() => window.__fit));
      await p.screenshot({ path: `${OUT}/${w}x${h}/${NAMES[n]}.png`, clip: { x: 0, y: 0, width: w, height: h } });
    }
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
