// Opening the upgrade screen right after another modal closes. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  createAfterDismiss,
  createShowGuard,
  DISMISS_FALLBACK_MS,
  SHOW_TIMEOUT_MS,
  SHOW_RETRY_DELAY_MS,
} from '../src/modalHandoff.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

/** A fake clock: timers fire only when advanced. */
function clock() {
  let now = 0;
  let id = 0;
  const timers = new Map();
  return {
    timers: {
      set: (fn, ms) => (timers.set(++id, { at: now + ms, fn }), id),
      clear: (h) => timers.delete(h),
    },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = end;
    },
    pending: () => timers.size,
  };
}

test('after-dismiss: the next step runs on onDismiss, at once and only once', () => {
  const c = clock();
  const h = createAfterDismiss(c.timers);
  let runs = 0;
  h.queue(() => runs++);
  c.advance(200); // preview still sliding away
  assert.equal(runs, 0);
  h.dismissed();
  assert.equal(runs, 1);
  assert.equal(c.pending(), 0, 'fallback timer cleared');
  c.advance(5000);
  h.dismissed();
  assert.equal(runs, 1);
});

test('after-dismiss: with no onDismiss the fallback runs it, so it can never hang', () => {
  const c = clock();
  const h = createAfterDismiss(c.timers);
  let runs = 0;
  h.queue(() => runs++);
  c.advance(DISMISS_FALLBACK_MS - 1);
  assert.equal(runs, 0);
  c.advance(1);
  assert.equal(runs, 1);
  h.dismissed(); // a late onDismiss does not run it again
  assert.equal(runs, 1);
});

test('after-dismiss: an ordinary close runs nothing; a second queue replaces the first; cancel drops it', () => {
  const c = clock();
  const h = createAfterDismiss(c.timers);
  let a = 0;
  let b = 0;
  h.dismissed();
  h.queue(() => a++);
  h.queue(() => b++);
  h.dismissed();
  assert.deepEqual([a, b], [0, 1]);
  h.queue(() => a++);
  h.cancel();
  c.advance(10000);
  h.dismissed();
  assert.equal(a, 0);
});

function guard(opts) {
  const c = clock();
  const log = [];
  let gaveUp = 0;
  const g = createShowGuard(c.timers, (v) => log.push(v), () => gaveUp++, opts);
  return { c, g, log, gaveUp: () => gaveUp };
}

test('show guard: a normal presentation (onShow arrives) is left alone', () => {
  const { c, g, log, gaveUp } = guard();
  g.open();
  c.advance(500);
  g.shown();
  c.advance(60000);
  assert.deepEqual(log, [true]);
  assert.equal(gaveUp(), 0);
});

test('show guard: a refused presentation is reset and tried again, then shows', () => {
  const { c, g, log, gaveUp } = guard();
  g.open();
  c.advance(SHOW_TIMEOUT_MS); // no onShow: iOS refused it
  assert.deepEqual(log, [true, false], 'visible goes false, clearing the native presented flag');
  c.advance(SHOW_RETRY_DELAY_MS);
  assert.deepEqual(log, [true, false, true], 'second try');
  g.shown();
  c.advance(60000);
  assert.deepEqual(log, [true, false, true]);
  assert.equal(gaveUp(), 0);
});

test('show guard: if every try is missed it ends closed, never stuck as shown, and the next tap works', () => {
  const { c, g, log, gaveUp } = guard();
  g.open();
  c.advance(60000);
  assert.deepEqual(log, [true, false, true, false]);
  assert.equal(gaveUp(), 1);
  assert.equal(c.pending(), 0);
  g.open(); // the next tap starts clean
  assert.deepEqual(log.at(-1), true);
  g.shown();
  c.advance(60000);
  assert.equal(log.at(-1), true);
});

test('show guard: opening while already shown does nothing (no hide later); close stops any retry', () => {
  const { c, g, log } = guard();
  g.open();
  g.shown();
  g.open();
  c.advance(60000);
  assert.deepEqual(log, [true]);
  g.close();
  assert.deepEqual(log, [true, false]);
  g.open();
  c.advance(SHOW_TIMEOUT_MS); // missed, retry pending
  g.close(); // the person gave up
  const before = log.length;
  c.advance(60000);
  assert.equal(log.length, before, 'no retry after close');
});

test('show guard: a late onShow from a try already given up on is ignored', () => {
  const { c, g, log } = guard();
  g.open();
  c.advance(SHOW_TIMEOUT_MS);
  g.shown(); // arrives in the gap, while that try is being closed
  c.advance(SHOW_RETRY_DELAY_MS);
  assert.deepEqual(log, [true, false, true], 'the retry still happens');
});

test('wiring: no screen opens the upgrade screen on a fixed timer', () => {
  const files = ['App.tsx', ...readdirSync(new URL('../src/screens/', import.meta.url)).map((f) => `src/screens/${f}`)];
  for (const f of files) {
    const code = read(f);
    assert.ok(!/setTimeout\([^;]*showPaywall/.test(code), `${f} opens the upgrade screen from a timer`);
  }
});

test('wiring: the report preview and the group sheet hand over on onDismiss', () => {
  const report = read('src/screens/Report.tsx');
  const handoff = report.slice(report.indexOf('const onPreviewGetPdf'), report.indexOf('};', report.indexOf('const onPreviewGetPdf')));
  assert.ok(handoff.indexOf("afterPreview.queue(() => showPaywallFor('reportPreview'))") >= 0);
  assert.ok(handoff.indexOf('afterPreview.queue(') < handoff.indexOf('setPreviewHtml(null)'), 'queue before closing');
  assert.ok(report.includes('onDismiss={afterPreview.dismissed}'));
  assert.ok(read('src/screens/ReportPreview.tsx').includes('onDismiss={onDismiss}'));

  const group = read('src/screens/GroupDetail.tsx');
  // 1.0.10: the free-cap branch is the 'paywall' case of takeAttendanceAction (src/rollFlow.ts).
  const cap = group.slice(group.indexOf("case 'paywall':"), group.indexOf('return;', group.indexOf("case 'paywall':")));
  assert.ok(cap.indexOf('afterClose.queue(showPaywall)') >= 0 && cap.indexOf('afterClose.queue(showPaywall)') < cap.indexOf('onClose()'));
  assert.match(group, /<Modal\s+visible=\{groupId != null\}[^>]*onDismiss=\{afterClose\.dismissed\}/);
});

test('wiring: deleting a group closes the edit sheet first, then the group page on its onDismiss', () => {
  // Closing both in the same moment left an empty page covering the app (a black screen until relaunch).
  const group = read('src/screens/GroupDetail.tsx');
  assert.match(group, /const afterEditGroup = useAfterDismiss\(\);/);
  assert.match(group, /await deleteGroup\(group\.id\);[\s\S]{0,400}?afterEditGroup\.queue\(onClose\);\s*setEditGroupOpen\(false\);\s*bumpData\(\);\s*\},/);
  assert.match(group, /<Modal\s+visible=\{editGroupOpen\}[\s\S]{0,300}?onDismiss=\{afterEditGroup\.dismissed\}/);
});

test('wiring: the upgrade screen Modal is driven by the guard and reports onShow', () => {
  const paywall = read('src/screens/Paywall.tsx');
  assert.match(paywall, /<Modal\s+visible=\{paywallModalVisible\}\s+onShow=\{paywallShown\}/);
  const state = read('src/state.tsx');
  for (const fn of ['showPaywall: () => {', 'showPaywallFor: (context: PaywallContext) => {']) {
    const body = state.slice(state.indexOf(fn), state.indexOf('},', state.indexOf(fn)));
    assert.ok(body.includes('paywallGuard.current?.open()'), fn);
  }
  const hide = state.slice(state.indexOf('hidePaywall: () => {'), state.indexOf('},', state.indexOf('hidePaywall: () => {')));
  assert.ok(hide.includes('paywallGuard.current?.close()'));
  assert.ok(state.includes('paywallShown: () => paywallGuard.current?.shown()'));
});
