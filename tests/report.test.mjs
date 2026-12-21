// PDF report (1.0.11): every table, totals and register, carries its own header row and is kept on
// one page, so no page starts with rows and no column names. WebKit, which prints the PDF on iOS,
// does not repeat a table header on a new page by itself. The legend, signature line and footer
// stay with the last register table, and every page has a half-inch margin (build 14).
// Runs the real buildReportHtml from src/report.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildReportHtml, REGISTER_ROWS, TOTALS_FIRST_ROWS, PDF_MARGIN } from '../src/report.ts';

const SETTINGS = { lockEnabled: false, orgName: 'Lincoln High School', leaderName: 'Ms. Rivera' };

/** A group with `n` people and `d` days, every mark Present. */
function report(n, d) {
  const people = Array.from({ length: n }, (_, i) => ({ id: i + 1, groupId: 1, name: `Person ${i + 1}`, note: '', active: true, sortKey: 0 }));
  const sessions = Array.from({ length: d }, (_, i) => ({
    id: 100 + i,
    groupId: 1,
    date: `2026-${String(9 + Math.floor(i / 28)).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
    title: '',
    note: '',
    createdAt: 0,
    presentCount: n,
    markedCount: n,
  }));
  const marks = Object.fromEntries(sessions.map((s) => [s.id, Object.fromEntries(people.map((p) => [p.id, 'present']))]));
  const totals = people.map((p) => ({ person: p, present: d, absent: 0, late: 0, excused: 0, marked: d, pct: 100 }));
  const group = { id: 1, name: 'Period 3 Biology', detail: 'Room 214', createdAt: 0, peopleCount: n, sessionCount: d, lastSessionDate: null };
  return { group, sessions, people, marks, totals, avgPct: 100 };
}

/** Every kept-whole block in order: { kind: 'totals' | 'register', html }. A block runs to the next one or </body>. */
function blocks(html) {
  const body = html.slice(0, html.indexOf('</body>'));
  const starts = [...body.matchAll(/<div class="block( tot)?">/g)];
  return starts.map((m, i) => ({
    kind: m[1] ? 'totals' : 'register',
    html: body.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : body.length),
  }));
}

/** The totals tables, each as { header: [column names], rows: [names] }. */
function totals(html) {
  return blocks(html)
    .filter((b) => b.kind === 'totals')
    .map(({ html: b }) => ({
      tables: (b.match(/<table>/g) ?? []).length,
      header: [...(b.match(/<thead>(.*?)<\/thead>/s)?.[1] ?? '').matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]),
      rows: [...b.matchAll(/<tr>\s*<td>([^<]*)<\/td>/g)].map((m) => m[1]),
    }));
}

/** The register tables, each as { heading, tables, header: [dates], rows: [names], legend, sig, footer }. */
function register(html) {
  return blocks(html)
    .filter((b) => b.kind === 'register')
    .map(({ html: b }) => ({
      heading: b.startsWith('<div class="block"><h2>Register</h2>'),
      tables: (b.match(/<table class="grid">/g) ?? []).length,
      header: [...(b.match(/<thead>(.*?)<\/thead>/s)?.[1] ?? '').matchAll(/<th class="d">([^<]*)<\/th>/g)].map((m) => m[1]),
      rows: [...b.matchAll(/<tr><td class="n">([^<]*)<\/td>/g)].map((m) => m[1]),
      legend: b.includes('<div class="legend">'),
      sig: b.includes('<div class="sig">'),
      footer: b.includes('<div class="footer">'),
    }));
}

const TOTALS_HEADER = ['Name', 'Present', 'Late', 'Absent', 'Excused', 'Attendance'];
const names = (n) => Array.from({ length: n }, (_, i) => `Person ${i + 1}`);

test('12 people, 15 days (the store screenshot group): one totals table and one register table, each with its header', () => {
  const html = buildReportHtml(report(12, 15), SETTINGS);
  const tot = totals(html);
  assert.equal(tot.length, 1);
  assert.deepEqual(tot[0].header, TOTALS_HEADER);
  assert.deepEqual(tot[0].rows, names(12));
  const reg = register(html);
  assert.equal(reg.length, 1);
  assert.equal(reg[0].heading, true);
  assert.equal(reg[0].tables, 1);
  assert.equal(reg[0].header.length, 15);
  assert.equal(reg[0].rows.length, 12);
  assert.match(html, /\.block \{ page-break-inside: avoid; break-inside: avoid; \}/);
});

test('24 people, 4 days (the build 13 iPhone PDF): the 24th person is in a totals table with its own header', () => {
  const html = buildReportHtml(report(24, 4), SETTINGS);
  const tot = totals(html);
  assert.deepEqual(tot.map((t) => t.rows.length), [16, 8]);
  assert.ok(tot.every((t) => t.tables === 1 && t.header.join() === TOTALS_HEADER.join()));
  assert.deepEqual(tot.flatMap((t) => t.rows), names(24));
  assert.equal(tot[1].rows.at(-1), 'Person 24');
  // Register split evenly, 12 and 12, so the second table and the signature fit together on one page.
  const reg = register(html);
  assert.deepEqual(reg.map((t) => t.rows.length), [12, 12]);
  assert.ok(reg.every((t) => t.header.length === 4));
});

test('legend, signature line and footer sit inside the last register block, and nothing comes after it', () => {
  for (const [n, d] of [[4, 2], [12, 15], [24, 4], [30, 15], [45, 20]]) {
    const html = buildReportHtml(report(n, d), SETTINGS);
    const reg = register(html);
    const last = reg.at(-1);
    assert.ok(last.legend && last.sig && last.footer, `${n} people, ${d} days`);
    assert.ok(reg.slice(0, -1).every((t) => !t.legend && !t.sig && !t.footer), `${n} people, ${d} days`);
    assert.equal(html.split('<div class="legend">').length, 2);
    assert.equal(html.split('<div class="sig">').length, 2);
    assert.equal(html.split('<div class="footer">').length, 2);
    // The last block closes and the body ends: no stray content that could land alone on a page.
    assert.match(html, /<div class="footer">[^<]*<\/div><\/div>\s*<\/body>/);
  }
});

test('45 people, 20 days: dates 18 + 2 across, people split evenly, every table with its own header', () => {
  const html = buildReportHtml(report(45, 20), SETTINGS);
  const reg = register(html);
  assert.equal(reg.length, 6);
  assert.deepEqual(reg.map((t) => t.header.length), [18, 18, 18, 2, 2, 2]);
  assert.deepEqual(reg.map((t) => t.rows.length), [15, 15, 15, 15, 15, 15]);
  assert.ok(reg.every((t) => t.tables === 1 && t.rows.length <= REGISTER_ROWS));
  assert.deepEqual(reg.map((t) => t.heading), [true, false, false, false, false, false], 'Register heading once, with the first table');
  // Every person appears once for each set of dates, in order.
  assert.deepEqual(reg.slice(0, 3).flatMap((t) => t.rows), names(45));
  assert.deepEqual(reg.slice(3).flatMap((t) => t.rows), names(45));
  // Totals: 16 under the title, then the other 29 split evenly.
  const tot = totals(html);
  assert.deepEqual(tot.map((t) => t.rows.length), [16, 15, 14]);
  assert.deepEqual(tot.flatMap((t) => t.rows), names(45));
});

test('every block fits one printable page with room to spare', () => {
  // iOS prints 792 x 612 pt less 36 pt margins = 720 x 540 pt. WebKit prints at its 1.25 shrink
  // (WebKitGTK measured 0.8 pt per px), so a page holds 540 / 0.8 = 675 px. Measured in WebKit:
  // row 25 px, table header row 28 px, Register heading 36 px, title and boxes 125 px,
  // legend, signature line and footer 100 px together.
  const page = 675 * 0.9;
  assert.ok(125 + 28 + TOTALS_FIRST_ROWS * 25 <= page, 'title and the first totals table');
  assert.ok(28 + REGISTER_ROWS * 25 <= page, 'a later totals table');
  assert.ok(36 + 28 + REGISTER_ROWS * 25 + 100 <= page, 'the Register heading, a full table, legend, signature and footer');
});

test('half-inch margins: iOS gets them from printToFileAsync, Android from @page, never both', () => {
  assert.equal(PDF_MARGIN, 36);
  const html = buildReportHtml(report(4, 2), SETTINGS);
  assert.match(html, /@page \{ size: letter landscape; margin: 0\.5in; \}/);
  // The body itself has no margin or padding of its own, so no page gets the margin twice.
  assert.match(html, /body \{ font-family: [^}]*margin: 0; \}/);
  assert.doesNotMatch(html.match(/body \{[^}]*\}/)[0], /padding/);
  const src = readFileSync(new URL('../src/report.ts', import.meta.url), 'utf8');
  const call = src.slice(src.indexOf('Print.printToFileAsync('), src.indexOf('});', src.indexOf('Print.printToFileAsync(')));
  assert.match(call, /width: 792/);
  assert.match(call, /height: 612/);
  assert.match(call, /margins: \{ top: m, right: m, bottom: m, left: m \}/);
  assert.match(src, /const m = PDF_MARGIN;/);
});

test('no people yet: the register still shows its date header, as before', () => {
  const html = buildReportHtml(report(0, 3), SETTINGS);
  const reg = register(html);
  assert.equal(reg.length, 1);
  assert.equal(reg[0].header.length, 3);
  assert.equal(reg[0].rows.length, 0);
  assert.ok(reg[0].sig && reg[0].footer);
  assert.deepEqual(totals(html).map((t) => t.rows.length), [0]);
});

test('no sessions: no register at all, signature and footer after the totals, as before', () => {
  const html = buildReportHtml(report(5, 0), SETTINGS);
  assert.equal(register(html).length, 0);
  assert.doesNotMatch(html, /Register/);
  assert.doesNotMatch(html, /class="legend"/);
  assert.match(html, /<div class="sig">/);
  assert.match(html, /<div class="footer">/);
});
