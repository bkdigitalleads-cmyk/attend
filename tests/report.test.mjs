// PDF register (1.0.11): every register table carries its own date header and is kept on one page,
// so no page starts with rows and no dates. WebKit, which prints the PDF on iOS, does not repeat a
// table header on a new page by itself. Runs the real buildReportHtml from src/report.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReportHtml, REGISTER_ROWS } from '../src/report.ts';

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

/** The register tables, each as { header: [dates], rows: [names] }, in order. */
function register(html) {
  const blocks = [...html.matchAll(/<div class="block">(.*?)<\/div>/gs)].map((m) => m[1]);
  return blocks.map((b) => ({
    heading: b.startsWith('<h2>Register</h2>'),
    tables: (b.match(/<table class="grid">/g) ?? []).length,
    header: [...(b.match(/<thead>(.*?)<\/thead>/s)?.[1] ?? '').matchAll(/<th class="d">([^<]*)<\/th>/g)].map((m) => m[1]),
    rows: [...b.matchAll(/<tr><td class="n">([^<]*)<\/td>/g)].map((m) => m[1]),
  }));
}

test('12 people, 15 days (the store screenshot group): one register table with its header, kept whole', () => {
  const html = buildReportHtml(report(12, 15), SETTINGS);
  const reg = register(html);
  assert.equal(reg.length, 1);
  assert.equal(reg[0].heading, true);
  assert.equal(reg[0].tables, 1);
  assert.equal(reg[0].header.length, 15);
  assert.equal(reg[0].rows.length, 12);
  assert.match(html, /\.block \{ page-break-inside: avoid; break-inside: avoid; \}/);
});

test('45 people, 20 days: six tables (18 + 2 dates across, 20 + 20 + 5 people down), each with its own header', () => {
  const reg = register(buildReportHtml(report(45, 20), SETTINGS));
  assert.equal(reg.length, 6);
  assert.deepEqual(reg.map((t) => t.header.length), [18, 18, 18, 2, 2, 2]);
  assert.deepEqual(reg.map((t) => t.rows.length), [20, 20, 5, 20, 20, 5]);
  assert.ok(reg.every((t) => t.tables === 1 && t.rows.length <= REGISTER_ROWS));
  assert.deepEqual(reg.map((t) => t.heading), [true, false, false, false, false, false], 'Register heading once, with the first table');
  // Every person appears once for each set of dates, in order.
  const names = Array.from({ length: 45 }, (_, i) => `Person ${i + 1}`);
  assert.deepEqual(reg.slice(0, 3).flatMap((t) => t.rows), names);
  assert.deepEqual(reg.slice(3).flatMap((t) => t.rows), names);
});

test('a table of REGISTER_ROWS people fits one landscape letter page with room to spare', () => {
  // Row about 21 px (10 px text, 4 px padding, border), header row about 22 px, heading about 35 px;
  // page 612 pt less 2 x 28 px margins = 556 px.
  assert.ok(35 + 22 + REGISTER_ROWS * 21 <= 556 * 0.9);
});

test('no people yet: the register still shows its date header, as before', () => {
  const reg = register(buildReportHtml(report(0, 3), SETTINGS));
  assert.equal(reg.length, 1);
  assert.equal(reg[0].header.length, 3);
  assert.equal(reg[0].rows.length, 0);
});

test('no sessions: no register at all, as before', () => {
  const html = buildReportHtml(report(5, 0), SETTINGS);
  assert.equal(register(html).length, 0);
  assert.doesNotMatch(html, /Register/);
});
