// Rating asks after saved roll calls (1.0.10 adds the 10th and the 25th).
// Runs the real src/reviews.ts with in-memory storage, a fake StoreKit and a fake offering
// (see hooks.mjs). Each "launch" is a fresh copy of the module, as after a cold start.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { rollCallReviewTrigger, ROLLCALL_MOMENTS } from '../src/reviewMoments.ts';

const storage = (globalThis.__storage ??= new Map());
const review = (globalThis.__review ??= { hasAction: true, requests: 0 });
const PAID = { lifetime: { product: { price: 59.99 } } };
const FREE_MODE = { lifetime: { product: { price: 0 } } };

let launches = 0;
const launch = () => import(`../src/reviews.ts?launch=${++launches}`);

beforeEach(() => {
  storage.clear();
  review.hasAction = true;
  review.requests = 0;
  globalThis.__offering = PAID;
});

/** Run one ask and let the 1.2 s StoreKit delay pass. */
async function ask(t, mod, saved) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await mod.maybeRequestReviewAfterRollCall(saved);
  t.mock.timers.tick(1300);
  t.mock.timers.reset();
  await Promise.resolve();
}

test('moments: first, 10th and 25th saved roll call, highest one reached', () => {
  assert.deepEqual(
    ROLLCALL_MOMENTS.map((m) => m.after),
    [25, 10, 1]
  );
  assert.equal(rollCallReviewTrigger(0), null);
  assert.equal(rollCallReviewTrigger(1), 'rollcall');
  assert.equal(rollCallReviewTrigger(9), 'rollcall');
  assert.equal(rollCallReviewTrigger(10), 'rollcall10');
  assert.equal(rollCallReviewTrigger(24), 'rollcall10');
  assert.equal(rollCallReviewTrigger(25), 'rollcall25');
  assert.equal(rollCallReviewTrigger(400), 'rollcall25');
});

test('10th saved roll call asks once, and never again on later launches', async (t) => {
  storage.set('attend.review.rollcall.v1', '1'); // asked after the first one long ago
  await ask(t, await launch(), 10);
  assert.equal(review.requests, 1);
  assert.equal(storage.get('attend.review.rollcall10.v1'), '1');
  await ask(t, await launch(), 11);
  await ask(t, await launch(), 24);
  assert.equal(review.requests, 1);
});

test('25th saved roll call asks once', async (t) => {
  storage.set('attend.review.rollcall.v1', '1');
  storage.set('attend.review.rollcall10.v1', '1');
  await ask(t, await launch(), 24);
  assert.equal(review.requests, 0);
  await ask(t, await launch(), 25);
  assert.equal(review.requests, 1);
  assert.equal(storage.get('attend.review.rollcall25.v1'), '1');
  await ask(t, await launch(), 40);
  assert.equal(review.requests, 1);
});

test('an update with 30 days saved asks once (the 25th), not three times', async (t) => {
  storage.set('attend.reviewAsked.v1', '1'); // pre-1.0.5 flag
  await ask(t, await launch(), 30);
  await ask(t, await launch(), 31);
  await ask(t, await launch(), 32);
  assert.equal(review.requests, 1);
  assert.equal(storage.get('attend.review.rollcall25.v1'), '1');
});

test('the old shared flag still counts as the first ask, but not as the new ones', async (t) => {
  storage.set('attend.reviewAsked.v1', '1');
  await ask(t, await launch(), 3);
  assert.equal(review.requests, 0);
  await ask(t, await launch(), 10);
  assert.equal(review.requests, 1);
});

test('same guards: one ask per launch', async (t) => {
  const mod = await launch();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await mod.maybeRequestReview('export');
  await mod.maybeRequestReviewAfterRollCall(10);
  t.mock.timers.tick(1300);
  t.mock.timers.reset();
  assert.equal(review.requests, 1);
  assert.equal(storage.get('attend.review.rollcall10.v1'), undefined, 'left for a later launch');
  await ask(t, await launch(), 10);
  assert.equal(review.requests, 2);
});

test('same guards: never in Free mode or without StoreKit, and the moment stays open', async (t) => {
  globalThis.__offering = FREE_MODE;
  await ask(t, await launch(), 10);
  globalThis.__offering = null; // store could not answer: treated as Free mode
  await ask(t, await launch(), 10);
  globalThis.__offering = PAID;
  review.hasAction = false;
  await ask(t, await launch(), 10);
  assert.equal(review.requests, 0);
  assert.equal(storage.get('attend.review.rollcall10.v1'), undefined);
  review.hasAction = true;
  await ask(t, await launch(), 10);
  assert.equal(review.requests, 1);
});

test('no ask before the first roll call', async (t) => {
  await ask(t, await launch(), 0);
  assert.equal(review.requests, 0);
  assert.equal(storage.size, 0);
});
