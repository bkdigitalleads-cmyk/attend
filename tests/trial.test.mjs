// Free-trial wording (1.0.11): every mention follows what the store reports for the plan it talks about.
// Runs the real src/trial.ts with a fake RevenueCat (see hooks.mjs); the screens are read as text.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getTrialEligibleIds, trialLabel, trialLeadPackage } from '../src/trial.ts';

const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
/** Source without comments, for checks on what the screen can show. */
const code = (f) => src(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const pkg = (packageType, id, price, intro = null) => ({
  packageType,
  identifier: `$rc_${packageType.toLowerCase()}`,
  product: { identifier: id, price, priceString: `$${price}`, introPrice: intro },
});
const days = (n) => ({ price: 0, periodNumberOfUnits: n, periodUnit: 'DAY' });

// The store today (Dec 2026): Yearly $29.99 with no trial, Weekly $4.99 with 3 days free, Lifetime $59.99.
const yearly = pkg('ANNUAL', 'attend_pro_yearly', 29.99);
const weekly = pkg('WEEKLY', 'attend_pro_weekly', 4.99, days(3));
const lifetime = pkg('LIFETIME', 'attend_pro_lifetime', 59.99);
const NOW = { annual: yearly, weekly, lifetime, availablePackages: [yearly, weekly, lifetime] };

/** What the Settings card and the first-launch screens say: the lead plan's trial, if any. */
async function leadTrial(off) {
  const p = trialLeadPackage(off);
  return p ? trialLabel(p, await getTrialEligibleIds([p])) : null;
}

beforeEach(() => {
  globalThis.__billing = true;
  globalThis.__eligibility = { attend_pro_weekly: 2, attend_pro_yearly: 2 };
});

test('today: no trial on the Settings card or the first-launch screens, because Yearly leads and has none', async () => {
  assert.equal(trialLeadPackage(NOW), yearly);
  assert.equal(await leadTrial(NOW), null);
});

test('today, on the upgrade screen: the Weekly row says 3 days free and the Yearly row does not', async () => {
  const eligible = await getTrialEligibleIds(NOW.availablePackages);
  assert.deepEqual([...eligible], ['attend_pro_weekly']);
  assert.equal(trialLabel(weekly, eligible), '3 days free');
  assert.equal(trialLabel(yearly, eligible), null);
  assert.equal(trialLabel(lifetime, eligible), null);
});

test('no trial wording for an Apple ID that already used it, or when the store cannot answer', async () => {
  globalThis.__eligibility = { attend_pro_weekly: 1 };
  assert.equal(trialLabel(weekly, await getTrialEligibleIds([weekly])), null);
  globalThis.__eligibility = {};
  assert.equal(trialLabel(weekly, await getTrialEligibleIds([weekly])), null);
  globalThis.__eligibility = { attend_pro_weekly: 2 };
  globalThis.__billing = false;
  assert.equal(trialLabel(weekly, await getTrialEligibleIds([weekly])), null);
});

test('if Yearly gets a trial again, the lead plan mentions it with its own length', async () => {
  const y7 = pkg('ANNUAL', 'attend_pro_yearly', 29.99, days(7));
  assert.equal(await leadTrial({ ...NOW, annual: y7, availablePackages: [y7, weekly, lifetime] }), '7 days free');
});

test('without Yearly in the offering, Weekly leads and its trial is mentioned', async () => {
  assert.equal(await leadTrial({ weekly, lifetime, availablePackages: [weekly, lifetime] }), '3 days free');
});

test('Free mode (Lifetime at 0): no lead-plan trial is mentioned, even if Yearly has one', async () => {
  // The Oct 2026 launch offer: Lifetime free while Yearly still had 7 days free. The upgrade screen
  // led with free Lifetime and the first-launch trial screens were skipped, but until 1.0.11 the
  // Settings card still said "Starts with 7 days free".
  const y7 = pkg('ANNUAL', 'attend_pro_yearly', 29.99, days(7));
  const free = pkg('LIFETIME', 'attend_pro_lifetime', 0);
  const off = { annual: y7, weekly, lifetime: free, availablePackages: [y7, weekly, free] };
  assert.equal(trialLeadPackage(off), null);
  assert.equal(await leadTrial(off), null);
});

test('the Settings card and the first-launch screens both take the lead plan from trialLeadPackage', () => {
  for (const f of ['screens/Settings.tsx', 'screens/Welcome.tsx']) {
    const s = src(f);
    assert.match(s, /const pkg = trialLeadPackage\(off\);/, f);
    assert.match(s, /trialLabel\(pkg, await getTrialEligibleIds\(\[pkg\]\)\)/, f);
    assert.doesNotMatch(code(f), /\d+ days? free/, `${f} has no fixed trial length`);
  }
  assert.match(src('screens/Settings.tsx'), /\{trial \? ` Starts with \$\{trial\}\.` : ''\}/);
});

test("the upgrade screen: each plan row uses its own plan's trial, the rest the selected plan's", () => {
  const s = src('screens/Paywall.tsx');
  assert.match(s, /const weeklyTrial = trialLabel\(weeklyPkg, trialEligible\);/);
  assert.match(s, /const annualTrial = trialLabel\(annualPkg, trialEligible\);/);
  assert.match(s, /const selectedTrial = selected \? trialLabel\(selected, trialEligible\) : null;/);
  assert.match(s, /weeklyTrial\s*\?\s*`\$\{weeklyTrial\}, then \$\{p\.product\.priceString\}\/week`/);
  assert.match(s, /annualTrial\s*\?\s*`\$\{annualTrial\}, then \$\{p\.product\.priceString\}\/year`/);
  // Subtitle, button, "No payment now" and the legal line use selectedTrial only.
  for (const re of [
    /selectedTrial \? `Start with \$\{selectedTrial\}\. `/,
    /`Continue with \$\{selectedTrial\}`/,
    /\) : selectedTrial \? \(/,
    /const trialPart = selectedTrial/,
  ]) {
    assert.match(s, re);
  }
  assert.doesNotMatch(code('screens/Paywall.tsx'), /\d+ days? free/, 'no fixed trial length');
});
