// Renders the five iPad store images at 2064 x 2752 into the given folder.
const { chromium } = require(process.env.NPMG + '/playwright');
const OUT = process.argv[2];
const NAMES = ['', '01-roll-call', '02-report-pdf', '03-groups', '04-totals-csv', '05-private'];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const ctx = await b.newContext({ viewport: { width: 2064, height: 2752 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  for (let n = 1; n <= 5; n++) {
    await p.goto(`file://${__dirname}/compose.html?n=${n}&raw=file://${__dirname}/raw`);
    await p.waitForFunction(() => document.title === 'ready');
    await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    await p.waitForTimeout(200);
    console.log(n, await p.evaluate(() => window.__fit));
    await p.screenshot({ path: `${OUT}/${NAMES[n]}.png`, clip: { x: 0, y: 0, width: 2064, height: 2752 } });
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
