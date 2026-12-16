// First-run attendance flow (1.0.10): when "Take attendance" shows, what it does,
// the "Saved." numbers, the plain-word report rows and the first-run tip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  canTakeAttendance,
  groupRowMeta,
  homeRowButtonLabel,
  personCountsText,
  ROLL_TIP,
  savedMessage,
  shouldShowRollTip,
  takeAttendanceAction,
} from '../src/rollFlow.ts';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('Take attendance today shows once the group has one active person', () => {
  assert.equal(canTakeAttendance(0), false);
  assert.equal(canTakeAttendance(1), true);
  assert.equal(canTakeAttendance(30), true);
});

test('group screen: the button is on both tabs, gated the same way, and pinned under the People list', () => {
  const g = read('src/screens/GroupDetail.tsx');
  assert.match(g, /const showTake = canTakeAttendance\(activePeople\.length\)/);
  const buttons = g.match(/<PillButton theme=\{theme\} label="Take attendance today" onPress=\{takeAttendance\} \/>/g) ?? [];
  assert.equal(buttons.length, 2, 'one per tab');
  const attendanceTab = g.slice(g.indexOf("seg === 'sessions' ? ("), g.indexOf('<KeyboardAvoidingView'));
  assert.ok(attendanceTab.includes('showTake ? (') && attendanceTab.includes('label="Take attendance today"'));
  const peopleTab = g.slice(g.indexOf('<KeyboardAvoidingView'), g.indexOf('</KeyboardAvoidingView>'));
  // After the list (so it stays put while the list scrolls), and only with someone to mark.
  assert.ok(peopleTab.indexOf('{showTake && (') > peopleTab.indexOf('renderItem={renderPerson}'));
  assert.ok(peopleTab.indexOf('label="Take attendance today"') > peopleTab.indexOf('{showTake && ('));
});

test('tabs read Attendance and People (n)', () => {
  const g = read('src/screens/GroupDetail.tsx');
  assert.ok(g.includes("{s === 'sessions' ? 'Attendance' : `People (${activePeople.length})`}"));
  assert.ok(!g.includes('Sessions ('));
});

test('Take attendance: add people first, reuse today, free limit, else start today', () => {
  const base = { activePeople: 4, hasToday: false, isPro: false, totalSessions: 2, freeLimit: 5 };
  assert.equal(takeAttendanceAction({ ...base, activePeople: 0 }), 'addPeople');
  assert.equal(takeAttendanceAction({ ...base, activePeople: 0, hasToday: true }), 'addPeople');
  assert.equal(takeAttendanceAction(base), 'create');
  assert.equal(takeAttendanceAction({ ...base, hasToday: true }), 'openToday');
  // At the free limit today's existing roll call still opens; a new one needs Pro.
  assert.equal(takeAttendanceAction({ ...base, totalSessions: 5, hasToday: true }), 'openToday');
  assert.equal(takeAttendanceAction({ ...base, totalSessions: 5 }), 'paywall');
  assert.equal(takeAttendanceAction({ ...base, totalSessions: 5, isPro: true }), 'create');
});

test('Groups home: each row has its own button, Add people when the group is empty', () => {
  assert.equal(homeRowButtonLabel(0), 'Add people');
  assert.equal(homeRowButtonLabel(1), 'Take attendance');
  const h = read('src/screens/Groups.tsx');
  assert.match(h, /hasToday: g\.lastSessionDate === todayIso\(\)/);
  assert.match(h, /if \(action === 'paywall'\) return showPaywall\(\);/);
  assert.match(h, /onOpenGroup\(g\.id, action === 'addPeople' \? 'people' : 'take'\)/);
  // The row and its button are siblings, so the rest of the row still opens the group.
  assert.match(h, /<Pressable onPress=\{\(\) => onOpenGroup\(item\.id\)\}/);
  // The group sheet waits for its own onShow before presenting the roll call over it.
  const g = read('src/screens/GroupDetail.tsx');
  assert.match(g, /onShow=\{markPresented\}/);
  assert.match(g, /if \(!presented \|\| !pendingTake\.current/);
});

test('Saved. X of Y present. (late counts as present, like the day list and the report)', () => {
  assert.equal(savedMessage({ present: 3, late: 0, absent: 1, excused: 0 }), 'Saved. 3 of 4 present.');
  assert.equal(savedMessage({ present: 2, late: 1, absent: 1, excused: 0 }), 'Saved. 3 of 4 present.');
  assert.equal(savedMessage({ present: 12, late: 1, absent: 0, excused: 1 }), 'Saved. 13 of 14 present.');
  assert.equal(savedMessage({ present: 0, late: 0, absent: 0, excused: 0 }), 'Saved.');
});

test('roll call: Save attendance at the bottom, back chevron, Delete at the end of the list with a confirm', () => {
  const r = read('src/screens/RollCall.tsx');
  assert.ok(r.includes('<PillButton theme={theme} label="Save attendance" onPress={save} />'));
  assert.ok(!/>Done</.test(r), 'no Done in the top bar');
  assert.match(r, /<Icon name="chevron-left"/);
  const header = r.slice(r.indexOf('styles.header'), r.indexOf('styles.titleRow'));
  assert.ok(!header.includes('remove'), 'Delete is not in the top bar');
  const footer = r.slice(r.indexOf('ListFooterComponent'), r.indexOf('styles.saveBar'));
  assert.ok(footer.includes('onPress={remove}') && footer.includes('Delete this day'));
  assert.match(r, /Alert\.alert\('Delete this day\?'/);
  // The saved counts go back to the group screen.
  assert.match(r, /kind: 'saved',\s+counts:/);
  const g = read('src/screens/GroupDetail.tsx');
  assert.match(g, /showSaved\(savedMessage\(outcome\.counts\)\)/);
});

test('note placeholder', () => {
  const r = read('src/screens/RollCall.tsx');
  assert.equal((r.match(/Add a note for this day \(optional\)/g) ?? []).length, 2);
  assert.ok(!r.includes('session name'));
});

test('report rows use plain words, only the non-zero counts', () => {
  assert.equal(personCountsText({ present: 3, late: 1, absent: 0, excused: 0 }), '3 present, 1 late');
  assert.equal(personCountsText({ present: 7, late: 2, absent: 0, excused: 3 }), '7 present, 2 late, 3 excused');
  assert.equal(personCountsText({ present: 0, late: 0, absent: 0, excused: 12 }), '12 excused');
  assert.equal(personCountsText({ present: 9, late: 1, absent: 1, excused: 1 }), '9 present, 1 late, 1 absent, 1 excused');
  assert.equal(personCountsText({ present: 0, late: 0, absent: 0, excused: 0 }), 'Not marked yet');
  const rep = read('src/screens/Report.tsx');
  assert.ok(rep.includes('{personCountsText(t)}'));
  assert.ok(!/\}P<\/Text>/.test(rep), 'no 1P 0L 0A 0E codes');
  assert.ok(rep.includes('styles.pctBar') && rep.includes('{t.pct}%'), 'bar and percent kept');
});

test('first-run tip: first roll call on an install, until the first save', () => {
  assert.equal(ROLL_TIP, 'Everyone starts present. Tap A, L or E to change someone.');
  assert.equal(shouldShowRollTip(false, 1), true);
  assert.equal(shouldShowRollTip(true, 1), false);
  assert.equal(shouldShowRollTip(false, 2), false, 'an update with saved days never sees it');
  const r = read('src/screens/RollCall.tsx');
  const save = r.slice(r.indexOf('const save = async'), r.indexOf('const remove'));
  assert.ok(save.includes("AsyncStorage.setItem(ROLL_TIP_DONE_KEY, '1')"));
});

test('Settings: example values read as examples, and Rate this app opens the review page', () => {
  const s = read('src/screens/Settings.tsx');
  assert.ok(s.includes('placeholder="e.g. Lincoln High School"'));
  assert.ok(s.includes('placeholder="e.g. Coach Rivera"'));
  assert.ok(s.includes("'https://apps.apple.com/app/id6815065594?action=write-review'"));
  assert.match(s, /Linking\.openURL\(WRITE_REVIEW_URL\)/);
  assert.ok(s.includes("rowText('Rate this app')"));
});

test('no emoji used as icons; one line icon set', () => {
  const files = ['App.tsx', 'src/LockGate.tsx', 'src/screens/Groups.tsx', 'src/screens/GroupDetail.tsx', 'src/screens/RollCall.tsx',
    'src/screens/Paywall.tsx', 'src/screens/Welcome.tsx', 'src/screens/Onboarding.tsx', 'src/screens/Report.tsx', 'src/screens/Settings.tsx'];
  for (const f of files) {
    const code = read(f);
    assert.ok(!/\p{Extended_Pictographic}/u.test(code.replace(/[✓✕]/g, '')), `${f} has an emoji`);
    assert.ok(!code.includes('＋'), `${f} has a full-width plus`);
  }
  assert.ok(read('src/icons.tsx').includes("from '@expo/vector-icons/Feather'"));
});

test('Groups home row line: days, not sessions, short enough for one line', () => {
  assert.equal(groupRowMeta(14, 12, '2026-11-24'), '14 people · 12 days · last Nov 24');
  assert.equal(groupRowMeta(1, 1, '2026-09-08'), '1 person · 1 day · last Sep 8');
  assert.equal(groupRowMeta(0, 0, null), '0 people · 0 days');
  assert.equal(groupRowMeta(4, 0, null), '4 people · 0 days');
  // Longest realistic line still within what fits beside the avatar and chevron on a 6.1 inch iPhone.
  assert.ok(groupRowMeta(128, 365, '2026-12-31').length <= 36);
  const h = read('src/screens/Groups.tsx');
  assert.ok(h.includes('{groupRowMeta(item.peopleCount, item.sessionCount, item.lastSessionDate)}'));
  assert.ok(!/'sessions?'/.test(h), 'no "session" on the home rows');
});
