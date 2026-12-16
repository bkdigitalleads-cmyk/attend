// Dark mode main button contrast. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lightTheme, darkTheme } from '../src/theme.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// WCAG 2 contrast ratio.
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('main button text is at least 4.5:1 on the accent in both themes', () => {
  for (const [name, t] of [['light', lightTheme], ['dark', darkTheme]]) {
    const ratio = contrast(t.onAccent, t.accent);
    assert.ok(ratio >= 4.5, `${name}: ${t.onAccent} on ${t.accent} is ${ratio.toFixed(2)}:1`);
  }
  // The old dark-mode pairing, white on amber, is what this replaced.
  assert.ok(contrast('#FFFFFF', darkTheme.accent) < 4.5);
});

test('the main button draws its text, spinner and check mark in theme.onAccent', () => {
  const src = read('src/components.tsx');
  const pill = src.slice(src.indexOf('export function PillButton'), src.indexOf('export function SectionTitle'));
  assert.ok(pill.includes("const fg = kind === 'primary' ? theme.onAccent : theme.accent;"));
  assert.ok(!/#fff/i.test(pill), 'no hard-coded white in PillButton');
  assert.ok(pill.includes('<ActivityIndicator size="small" color={fg} />'));
  assert.ok(pill.includes("{ color: fg }]}>{showDone ? '✓' : label}"));
});

test('Continue and Get this report as a PDF are PillButtons, so they pick up the colour', () => {
  const paywall = read('src/screens/Paywall.tsx');
  assert.match(paywall, /<PillButton\s+theme=\{theme\}\s+label=\{\s+purchasing/);
  assert.ok(read('src/screens/ReportPreview.tsx').includes('<PillButton theme={theme} label="Get this report as a PDF"'));
});

test('dark mode: the Late chip and the selected group chip use the dark ink on amber (1.0.10)', () => {
  // The Late chip is filled with theme.warn, which in dark mode is the amber accent.
  assert.equal(darkTheme.warn, darkTheme.accent);
  const late = contrast(darkTheme.onAccent, darkTheme.warn);
  assert.ok(late >= 4.5, `Late chip ink is ${late.toFixed(2)}:1`);
  assert.ok(contrast('#FFFFFF', darkTheme.warn) < 4.5, 'white on amber is what this replaced');

  const roll = read('src/screens/RollCall.tsx');
  assert.match(roll, /function chipInk\(theme: Theme, s: Status\): string \{\s+return theme\.isDark && s === 'late' \? theme\.onAccent : '#fff';/);
  assert.ok(roll.includes('color: active ? chipInk(theme, s) : theme.textSecondary'));

  const report = read('src/screens/Report.tsx');
  assert.ok(report.includes("color: active ? theme.onAccent : theme.text }]}>{g.name}"));
  assert.ok(report.includes('backgroundColor: active ? theme.accent : theme.card'), 'the selected chip is filled with the accent');
});
