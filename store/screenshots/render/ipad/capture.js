// Raw iPad screens for the store set: the real 1.0.12 components (web export), dark, Pro, fixed clock.
// 834 x 1194 pt (an 11 inch iPad upright) at 2x, with the iPad's safe areas (24 pt top, 20 pt bottom).
const { chromium } = require(process.env.NPMG + '/playwright');
const OUT = __dirname + '/raw';
const W = 834, H = 1194;
const CSS = `* { font-family: Inter, -apple-system, sans-serif !important; }
  [style*="feather"] { font-family: feather !important; }
  textarea, input { caret-color: transparent !important; }`;
async function open(browser, store) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, colorScheme: 'dark', hasTouch: true });
  await ctx.clock.setFixedTime(new Date('2026-12-16T09:41:00'));
  await ctx.addInitScript((store) => {
    localStorage.setItem('attend.onboarded.v1', '1');
    localStorage.setItem('attend.installDay.v1', '2026-10-01');
    localStorage.setItem('attend.settings.v1', JSON.stringify({ lockEnabled: false, orgName: 'Lincoln High School', leaderName: 'Ms. Rivera' }));
    window.__PRO = true; window.__PAD = true; window.__STORE = store;
  }, store);
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 24, bottom: 20, left: 0, right: 0 } }).catch((e) => console.log('no safe area override:', e.message.slice(0, 80)));
  p.on('pageerror', (e) => { if (!/sandboxed/.test(e.message)) console.log('pageerror', e.message.slice(0, 160)); });
  await p.goto('http://localhost:8125/');
  await p.addStyleTag({ content: CSS });
  await p.waitForTimeout(1200);
  return p;
}
const tap = async (p, t) => { await p.getByText(t, { exact: typeof t === 'string' }).last().click(); };
const shot = (p, name) => p.screenshot({ path: `${OUT}/${name}.png` });
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  // 3: home with four groups
  let p = await open(browser, {});
  await shot(p, 'home');
  // 1: roll call for Varsity Soccer (16 people fill an iPad), two exceptions tapped
  await p.getByText('Take attendance', { exact: true }).nth(1).click(); await p.waitForTimeout(1000);
  await p.getByLabel('Grace Okafor Absent').last().click();
  await p.getByLabel('Maya Singh Late').last().click();
  await p.waitForTimeout(400);
  await shot(p, 'roll');
  await p.context().close();
  // 5: report, per-person totals; and the report HTML for the PDF image
  p = await open(browser, { groups: ['Period 3 Biology'] });
  await tap(p, 'Report'); await p.waitForTimeout(800);
  await shot(p, 'report-top');
  await tap(p, 'Create PDF'); await p.waitForTimeout(1500);
  const html = await p.evaluate(() => window.__lastHtml || '');
  require('fs').writeFileSync(__dirname + '/report.html', html);
  console.log('report html', html.length, 'chars');
  // 6: settings, privacy
  await tap(p, 'Settings'); await p.waitForTimeout(700);
  await shot(p, 'settings');
  await p.context().close();
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
