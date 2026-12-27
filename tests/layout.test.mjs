// iPad layout (1.0.12): the app is one column, as wide as an iPhone screen and no wider than
// CONTENT_MAX_WIDTH on an iPad, in any orientation or window size. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CONTENT_MAX_WIDTH, WIDEST_PHONE, column, columnWidth } from '../src/layout.ts';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
/** Code without its comments. */
const code = (p) => src(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const count = (s, re) => (s.match(re) ?? []).length;
const SCREENS = readdirSync(new URL('../src/screens/', import.meta.url)).filter((f) => f.endsWith('.tsx')).map((f) => `src/screens/${f}`);
const FULL_SCREEN = SCREENS.filter((f) => /presentationStyle="fullScreen"/.test(code(f)));

test('an iPhone keeps its whole width; an iPad is held to the column', () => {
  // Every iPhone the app runs on, in points, and narrow iPad windows (Slide Over, a resized window).
  for (const w of [320, 375, 390, 393, 402, 414, 430, 440, 507]) assert.equal(columnWidth(w), w, `${w} pt`);
  assert.ok(CONTENT_MAX_WIDTH > WIDEST_PHONE, 'the column is wider than the widest iPhone, so no phone changes');
  // iPad mini, iPad, Air and Pro, portrait and landscape.
  for (const w of [744, 768, 820, 834, 1024, 1032, 1133, 1180, 1210, 1366, 1376]) assert.equal(columnWidth(w), CONTENT_MAX_WIDTH, `${w} pt`);
  assert.equal(columnWidth(0), 0);
  assert.equal(columnWidth(-5), 0);
  assert.deepEqual({ ...column }, { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' });
});

test('app.json: iPad is on and can share the screen; the iPhone app stays portrait; 1.0.12 build 16', () => {
  const app = JSON.parse(src('app.json')).expo;
  assert.equal(app.ios.supportsTablet, true);
  // Not full-screen-only: Split View, Slide Over and resized windows stay available, which also means every orientation on iPad.
  assert.ok(!app.ios.requireFullScreen);
  assert.ok(!app.ios.isTabletOnly);
  assert.equal(app.orientation, 'portrait');
  assert.equal(app.version, '1.0.12');
  assert.equal(app.ios.buildNumber, '16');
});

test('the tabs and the first-launch screens sit in the column; the tab bar runs edge to edge with its tabs in the column', () => {
  const app = code('App.tsx');
  assert.equal(count(app, /<Column fill>/g), 2);
  assert.match(app, /<Column fill>\s*\{step === 'welcome' && <Welcome onDone=\{finishWelcome\} \/>\}\s*\{step === 'question' && <Onboarding onDone=\{finishOnboarding\} \/>\}\s*<\/Column>/);
  assert.match(app, /<Column fill>\s*\{tab === 'groups' && <GroupsScreen[^\n]*\}\s*\{tab === 'report' && <ReportScreen \/>\}\s*\{tab === 'settings' && <SettingsScreen \/>\}\s*<\/Column>/);
  assert.match(app, /styles\.tabBar,[\s\S]{0,200}?>\s*<Column style=\{styles\.tabRow\}>\s*\{TABS\.map\(/);
  assert.match(app, /tabBar: \{ borderTopWidth: StyleSheet\.hairlineWidth, paddingTop: 8 \},\s*tabRow: \{ flexDirection: 'row' \},/);
  // The upgrade screens are Modals of their own, outside the column wrappers.
  assert.ok(!/<Column[^>]*>\s*(\{[^}]*\}\s*)*<PaywallModal/.test(app));
});

test('every full-screen screen: header and bottom bars edge to edge, their rows and the body in the column', () => {
  assert.deepEqual(FULL_SCREEN, ['src/screens/GroupDetail.tsx', 'src/screens/ReportPreview.tsx', 'src/screens/RollCall.tsx']);
  for (const f of FULL_SCREEN) {
    const s = code(f);
    assert.match(s, /import \{[^}]*\bColumn\b[^}]*\} from '\.\.\/components';/, f);
    // The header bar has its background and no side padding; the row inside carries the padding.
    assert.match(s, /<View\s+style=\{\[\s*styles\.header,[\s\S]{0,220}?\]\}\s*>\s*<Column style=\{styles\.headerRow\}>/, `${f}: header row`);
    assert.match(s, /\n  header: \{\n(?:    (?!paddingHorizontal)[^\n]*\n)+  \},\n  headerRow: \{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: (16|20) \},/, `${f}: header styles`);
    // Bottom bars: same split.
    assert.match(s, /<Column style=\{styles\.barColumn\}>\s*<PillButton /, `${f}: bottom bar`);
    assert.match(s, /\n  (bottomBar|saveBar|bottom): \{ (?!.*paddingHorizontal)[^\n]*borderTopWidth[^\n]*\},\n  barColumn: \{ paddingHorizontal: 20 \},/, `${f}: bottom bar styles`);
  }
  const group = code('src/screens/GroupDetail.tsx');
  assert.equal(count(group, /<Column fill>\s*<FlatList/g), 2, 'both lists of a group');
  assert.match(group, /<View style=\{\[styles\.titleBlock, column\]\}>/);
  assert.match(group, /<Column>\s*<View style=\{\[styles\.segWrap,/, 'the switch has a margin, so it sits inside a Column');
  const roll = code('src/screens/RollCall.tsx');
  assert.equal(count(roll, /<Column fill>\s*<FlatList/g), 1);
  assert.match(roll, /<View style=\{\[styles\.titleRow, column\]\}>/);
  assert.match(roll, /<View style=\{\[styles\.summary, column\]\}>/);
  assert.match(roll, /<Text style=\{\[styles\.tip, column, /);
  // The date hint still hangs from the whole header bar, as before.
  assert.match(roll, /<\/Column>\s*\{dateHint\.text && \(\s*<View style=\{styles\.dateHintWrap\}/);
  // A view given the column style directly must not have a margin (width 100% plus a margin overflows).
  for (const [f, names] of [['src/screens/GroupDetail.tsx', ['titleBlock']], ['src/screens/RollCall.tsx', ['titleRow', 'summary', 'tip']], ['src/screens/Paywall.tsx', ['scroll']]]) {
    for (const n of names) {
      const line = code(f).match(new RegExp(`\\n  ${n}: \\{([^\\n]*)\\},`))?.[1] ?? '';
      assert.ok(line, `${f} ${n}`);
      assert.ok(!/margin(Left|Right|Horizontal)?:|\bmargin:/.test(line), `${f} ${n} has a side margin`);
    }
  }
});

test('the upgrade screen: headline, features, plans, button and the legal lines all in the column', () => {
  const s = code('src/screens/Paywall.tsx');
  assert.match(s, /contentContainerStyle=\{\[styles\.scroll, column\]\}/);
  assert.match(s, /<View style=\{\[styles\.bottom, \{[^\n]*\}\]\}>\s*<Column style=\{styles\.bottomColumn\}>\s*\{loading \? \(/);
  assert.match(s, /Privacy Policy\s*<\/Text>\s*<\/View>\s*<\/Column>\s*<\/View>\s*<\/View>\s*<\/Modal>/);
  assert.match(s, /\n  bottom: \{ borderTopWidth: StyleSheet\.hairlineWidth, paddingTop: 10 \},\n  bottomColumn: \{ paddingHorizontal: 20, gap: 6 \},/);
});

test('full-screen screens turn with an iPad; the iPhone app stays portrait', () => {
  for (const f of SCREENS) {
    const s = code(f);
    const full = count(s, /presentationStyle="fullScreen"/g);
    assert.equal(count(s, /presentationStyle="fullScreen"\s+supportedOrientations=\{SCREEN_ORIENTATIONS\}/g), full, f);
  }
  assert.equal(FULL_SCREEN.length, 3);
  const c = code('src/components.tsx');
  assert.match(c, /SCREEN_ORIENTATIONS[^=]*=\s*Platform\.OS === 'ios' && Platform\.isPad\s*\? \['portrait', 'portrait-upside-down', 'landscape', 'landscape-left', 'landscape-right'\]\s*: \['portrait'\];/);
});

test('wording: the app says iPad on an iPad', () => {
  const c = code('src/components.tsx');
  assert.match(c, /export const DEVICE_NAME = Platform\.OS === 'ios' && Platform\.isPad \? 'iPad' : 'iPhone';/);
  assert.match(code('src/screens/Settings.tsx'), /never leave this \{DEVICE_NAME\}\./);
  assert.match(code('src/screens/Report.tsx'), /share it from your \{DEVICE_NAME === 'iPad' \? 'iPad' : 'phone'\}\./);
  assert.match(code('src/screens/Welcome.tsx'), /Nothing leaves your \$\{DEVICE_NAME === 'iPad' \? 'iPad' : 'phone'\}\./);
  for (const f of [...SCREENS, 'App.tsx', 'src/LockGate.tsx']) {
    assert.ok(!/(this|your) iPhone/.test(code(f)), f);
    // "phone" is only ever the iPhone half of a line that says iPad on an iPad.
    assert.ok(!/(this|your|the) phone\b/i.test(code(f)), f);
  }
  assert.match(src('src/report.ts'), /Recorded with Attendance Tracker: Check In for iPhone and iPad\./);
});
