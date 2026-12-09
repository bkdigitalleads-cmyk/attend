// Disabled buttons say what is missing. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { HINTS, requiredHint, nextDayHint } from '../src/hints.ts';
import { parseRosterNames } from '../src/db.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const screens = readdirSync(new URL('../src/screens/', import.meta.url)).map((f) => `src/screens/${f}`);
const appSource = ['App.tsx', 'src/LockGate.tsx', ...screens].map((p) => [p, read(p)]);

test('every hint is one short plain line', () => {
  for (const [key, msg] of Object.entries(HINTS)) {
    assert.ok(msg.length > 0 && msg.length <= 40, `${key} is ${msg.length} characters`);
    assert.ok(!msg.includes('\n'), key);
    assert.ok(msg.endsWith('.'), key);
    assert.ok(!/[\u2014\u2013]/.test(msg), `${key} has a dash`);
  }
});

test('required fields: empty or blank gives the hint, any text clears it', () => {
  for (const v of ['', ' ', '\n\t ']) {
    assert.equal(requiredHint(v, 'groupName'), 'Name the group first.');
    assert.equal(requiredHint(v, 'addPerson'), 'Type a name first.');
    assert.equal(requiredHint(v, 'personName'), 'Add a name first.');
  }
  assert.equal(requiredHint('Period 3', 'groupName'), null);
  assert.equal(requiredHint(' Ava ', 'addPerson'), null);
});

test('paste roster: blank, commas or semicolons alone count as no names', () => {
  for (const v of ['', '   ', ' , ;\n\n,']) assert.deepEqual(parseRosterNames(v), []);
  assert.deepEqual(parseRosterNames('Ava Johnson\nLiam Chen, Sofia; '), ['Ava Johnson', 'Liam Chen', 'Sofia']);
});

test('roll call next-day arrow: hint only when the session is already dated today', () => {
  assert.equal(nextDayHint('2026-12-09', '2026-12-09'), 'A session can’t be moved past today.');
  assert.equal(nextDayHint('2026-12-08', '2026-12-09'), null);
});

test('every disabled PillButton says why when tapped', () => {
  for (const [path, code] of appSource) {
    const buttons = code.split('<PillButton').slice(1).map((b) => b.slice(0, b.indexOf('/>')));
    for (const b of buttons) {
      if (b.includes('disabled=')) assert.ok(b.includes('onDisabledPress='), `${path}: disabled PillButton without onDisabledPress`);
    }
  }
});

test('no Pressable is silently disabled, except the first-launch ✕ while it is hidden', () => {
  for (const [path, code] of appSource) {
    const pressables = code.split('<Pressable').slice(1).map((b) => b.slice(0, b.indexOf('>')));
    for (const p of pressables) {
      if (!/\sdisabled=/.test(p)) continue;
      // The paywall ✕ is invisible (opacity 0, hidden from VoiceOver) for its first 3 seconds on first launch.
      assert.equal(path, 'src/screens/Paywall.tsx');
      assert.ok(p.includes('disabled={!canClose}'));
    }
  }
});

test('every hint is wired to a button', () => {
  const all = appSource.map(([, c]) => c).join('\n');
  for (const key of Object.keys(HINTS)) {
    const used =
      all.includes(`HINTS.${key}`) ||
      all.includes(`'${key}')`) ||
      (key === 'pastToday' && all.includes('nextDayHint('));
    assert.ok(used, `${key} is not used`);
  }
});
