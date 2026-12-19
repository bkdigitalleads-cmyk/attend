// Raw app screens for the store set: real 1.0.10 components (web export), dark, Pro, fixed clock.
const { chromium } = require('playwright');
const OUT = __dirname + '/raw';
const W = 440, H = 956; // 6.9 inch iPhone in points
const CSS = `* { font-family: Inter, -apple-system, sans-serif !important; }
  [style*="feather"] { font-family: feather !important; }
  textarea, input { caret-color: transparent !important; }
  #fake-home { position: fixed; bottom: 8px; left: 50%; width: 150px; height: 5px; margin-left: -75px; border-radius: 3px; background: #eceff7; z-index: 99999; pointer-events: none; }`;
async function open(browser, store, h = H) {
  const ctx = await browser.newContext({ viewport: { width: W, height: h }, deviceScaleFactor: 3, colorScheme: 'dark', hasTouch: true });
  await ctx.clock.setFixedTime(new Date('2026-12-16T09:41:00'));
  await ctx.addInitScript((store) => {
    localStorage.setItem('attend.onboarded.v1', '1');
    localStorage.setItem('attend.installDay.v1', '2026-10-01');
    localStorage.setItem('attend.settings.v1', JSON.stringify({ lockEnabled: false, orgName: 'Lincoln High School', leaderName: 'Ms. Rivera' }));
    window.__PRO = true;
    window.__STORE = store;
  }, store);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { if (!/sandboxed/.test(e.message)) console.log('pageerror', e.message); });
  await p.goto('http://localhost:8125/');
  await p.addStyleTag({ content: CSS });
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 'fake-home'; document.body.appendChild(d); });
  await p.waitForTimeout(1000);
  return p;
}
const tap = async (p, t) => { await p.getByText(t, { exact: typeof t === 'string' }).last().click(); };
const shot = (p, name) => p.screenshot({ path: `${OUT}/${name}.png` });
(async () => {
  const browser = await chromium.launch();
  // 3: home with four groups
  let p = await open(browser, {});
  await shot(p, 'home');
  // 1: roll call for Period 3 Biology, two exceptions tapped
  await p.getByText('Take attendance', { exact: true }).first().click(); await p.waitForTimeout(1000);
  await p.getByLabel('Ethan Brown Absent').last().click();
  await p.getByLabel('Isabella Nguyen Late').last().click();
  await p.waitForTimeout(400);
  await shot(p, 'roll');
  await p.context().close();
  // 5: report, per-person totals and CSV export
  p = await open(browser, { groups: ['Period 3 Biology'] });
  await tap(p, 'Report'); await p.waitForTimeout(800);
  await shot(p, 'report-top');
  await p.getByText('CSV spreadsheet', { exact: true }).last().evaluate((el) => {
    let n = el; while (n && !(n.scrollHeight > n.clientHeight + 4 && getComputedStyle(n).overflowY !== 'visible')) n = n.parentElement;
    const r = el.getBoundingClientRect(); if (n) n.scrollTop += r.top - 120;
  });
  await p.waitForTimeout(500);
  await shot(p, 'report');
  // 6: settings, privacy
  await tap(p, 'Settings'); await p.waitForTimeout(700);
  await shot(p, 'settings');
  await p.context().close();
  // 4: paste a whole roster into a new group
  p = await open(browser, { groups: ['Period 3 Biology', 'Varsity Soccer', 'Chess Club'], emptyGroups: [{ name: 'Period 5 Chemistry', detail: 'Room 118' }] });
  await tap(p, 'Add people'); await p.waitForTimeout(900);
  await shot(p, 'people-empty');
  await p.context().close();
  // iOS shows the paste screen as a sheet 69 pt below the top; render it at that height.
  p = await open(browser, { groups: ['Period 3 Biology', 'Varsity Soccer', 'Chess Club'], emptyGroups: [{ name: 'Period 5 Chemistry', detail: 'Room 118' }] }, H - 69);
  await p.evaluate(() => document.getElementById('fake-home').remove());
  await tap(p, 'Add people'); await p.waitForTimeout(900);
  await tap(p, 'Paste a whole roster…'); await p.waitForTimeout(900);
  const names = ['Abigail Turner', 'Benjamin Ortiz', 'Camila Reyes', 'Daniel Okafor', 'Grace Liu', 'Henry Walsh', 'Jayden Brooks', 'Leah Goldberg', 'Mateo Alvarez', 'Nina Kowalski', 'Omar Haddad', 'Priya Sharma'];
  await p.locator('textarea').last().fill(names.join('\n'));
  await p.locator('textarea').last().blur();
  await p.waitForTimeout(400);
  await shot(p, 'paste');
  await tap(p, 'Add'); await p.waitForTimeout(900);
  await shot(p, 'pasted-result');
  await p.context().close();
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
