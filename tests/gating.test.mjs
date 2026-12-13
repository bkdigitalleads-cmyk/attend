// Report preview gating: free users can never export, Pro users skip the preview.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pdfTapAction, csvTapAction } from '../src/gating.ts';
import { buildReportHtml, buildPreviewHtml, PREVIEW_PAGE } from '../src/report.ts';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('free user, PDF: preview when there are sessions, upgrade screen when there are none, never an export', () => {
  assert.equal(pdfTapAction(false, 0), 'paywall');
  for (const n of [1, 2, 5, 40, 500]) assert.equal(pdfTapAction(false, n), 'preview');
  for (let n = 0; n < 50; n++) assert.notEqual(pdfTapAction(false, n), 'export');
});

test('Pro user, PDF: exports straight away and never sees the preview', () => {
  for (const n of [1, 2, 5, 40, 500]) assert.equal(pdfTapAction(true, n), 'export');
  assert.equal(pdfTapAction(true, 0), 'empty');
  for (let n = 0; n < 50; n++) assert.notEqual(pdfTapAction(true, n), 'preview');
});

test('CSV is unchanged: free gets the upgrade screen, Pro exports', () => {
  for (let n = 0; n < 50; n++) assert.equal(csvTapAction(false, n), 'paywall');
  assert.equal(csvTapAction(true, 0), 'empty');
  assert.equal(csvTapAction(true, 3), 'export');
});

function sampleReport() {
  const people = [
    { id: 1, groupId: 7, name: 'Ava Johnson', note: '', active: true, sortKey: 0 },
    { id: 2, groupId: 7, name: 'Liam <Chen> & Co', note: '', active: true, sortKey: 0 },
  ];
  const sessions = [
    { id: 11, groupId: 7, date: '2026-11-02', title: '', note: '', createdAt: 0, presentCount: 2, markedCount: 2 },
    { id: 12, groupId: 7, date: '2026-11-09', title: '', note: '', createdAt: 0, presentCount: 1, markedCount: 2 },
  ];
  return {
    group: { id: 7, name: 'Period 3 Biology', detail: 'Room 214', createdAt: 0, peopleCount: 2, sessionCount: 2, lastSessionDate: '2026-11-09' },
    sessions,
    people,
    marks: { 11: { 1: 'present', 2: 'present' }, 12: { 1: 'present', 2: 'absent' } },
    totals: [
      { person: people[0], present: 2, absent: 0, late: 0, excused: 0, marked: 2, pct: 100 },
      { person: people[1], present: 1, absent: 1, late: 0, excused: 0, marked: 2, pct: 50 },
    ],
    avgPct: 75,
  };
}
const settings = { lockEnabled: false, orgName: 'Lincoln High', leaderName: 'Coach Rivera' };

test('the preview is the real report HTML with the group’s own names, dates and totals', () => {
  const report = buildReportHtml(sampleReport(), settings);
  const preview = buildPreviewHtml(report);
  // Everything in the report body is in the preview, unchanged.
  const body = report.slice(report.indexOf('<body>'), report.indexOf('</body>'));
  assert.ok(preview.includes(body));
  for (const text of ['Period 3 Biology', 'Ava Johnson', 'Liam &lt;Chen&gt; &amp; Co', 'Lincoln High', 'Coach Rivera', '11/2', '11/9', '75%', '50%']) {
    assert.ok(preview.includes(text), text);
  }
});

test('the preview carries a diagonal "Preview" mark on every page and blocks selection', () => {
  const preview = buildPreviewHtml(buildReportHtml(sampleReport(), settings));
  // One mark element, over the content (after it, z-index above), tiled once per page height.
  assert.equal(preview.split('class="preview-mark"').length, 2);
  assert.ok(preview.indexOf('class="preview-mark"') > preview.indexOf('Coach Rivera'));
  assert.match(preview, /\.preview-mark \{[^}]*z-index: 10;[^}]*pointer-events: none;/);
  assert.ok(preview.includes('background-repeat: repeat-y'));
  assert.ok(preview.includes(`background-size: ${PREVIEW_PAGE.width}px ${PREVIEW_PAGE.height}px`));
  const svg = decodeURIComponent(preview.match(/data:image\/svg\+xml,([^"]+)"/)[1]);
  assert.match(svg, /rotate\(-37.7 /);
  assert.match(svg, />Preview<\/text>/);
  assert.ok(preview.includes('user-select: none'));
  assert.ok(preview.includes('-webkit-touch-callout: none'));
  assert.ok(!/<script/i.test(preview));
  assert.ok(!/<a\s/i.test(preview));
});

test('the preview screen has no way to print, share, copy or save', () => {
  const screen = src('src/screens/ReportPreview.tsx');
  const imports = screen.split('\n').filter((l) => l.startsWith('import ')).join('\n');
  for (const banned of ['expo-print', 'expo-sharing', 'expo-file-system', 'clipboard', 'Share', '../report']) {
    assert.ok(!imports.includes(banned), `ReportPreview.tsx imports ${banned}`);
  }
  for (const prop of [
    'javaScriptEnabled={false}',
    'textInteractionEnabled={false}',
    'menuItems={[]}',
    'allowsLinkPreview={false}',
    'dataDetectorTypes="none"',
    "onShouldStartLoadWithRequest={(req) => req.url.startsWith('about:')}",
  ]) {
    assert.ok(screen.includes(prop), `ReportPreview.tsx is missing ${prop}`);
  }
  assert.match(screen, /suppressMenuItems=\{\[[^\]]*'copy'[^\]]*'share'[^\]]*\]\}/);
  assert.ok(screen.includes('<LockOverlay />'), 'roster data in a Modal needs the Face ID overlay');
});

test('Report screen: only the export branch makes a file; the preview branch only builds HTML', () => {
  const screen = src('src/screens/Report.tsx');
  const onPdf = screen.slice(screen.indexOf('const onPdf = () =>'), screen.indexOf('const onCsv = () =>'));
  const branch = (name) => {
    const start = onPdf.indexOf(`case '${name}':`);
    const end = onPdf.indexOf('case ', start + 1);
    return onPdf.slice(start, end === -1 ? undefined : end);
  };
  assert.ok(branch('export').includes('generateAndSharePdf'));
  for (const name of ['preview', 'paywall', 'empty']) {
    for (const call of ['generateAndSharePdf', 'Sharing.', 'Print.', 'runExport', 'File(']) {
      assert.ok(!branch(name).includes(call), `${name} branch calls ${call}`);
    }
  }
  assert.ok(branch('preview').includes('buildPreviewHtml(buildReportHtml('));
  // The single call site of generateAndSharePdf is the export branch.
  assert.equal(screen.split('generateAndSharePdf(').length, 2);
  // "Get this report as a PDF" opens the upgrade screen with the report headline.
  assert.ok(screen.includes("showPaywallFor('reportPreview')"));
});

test('upgrade screen opened from the preview changes only the headline', () => {
  const paywall = src('src/screens/Paywall.tsx');
  assert.ok(paywall.includes("paywallContext === 'reportPreview' ? 'Hand in this report.' : 'Take roll in seconds.\\nHand in the report.'"));
  assert.equal(paywall.split('paywallContext').length, 3, 'paywallContext is read once and used once');
});

test('Report tab: the export cards come before the By person list', () => {
  const screen = src('src/screens/Report.tsx');
  const jsx = screen.slice(screen.indexOf('  return (\n    <ScrollView'));
  const stats = jsx.indexOf('styles.statsCard');
  const pdf = jsx.indexOf('Attendance report PDF');
  const csv = jsx.indexOf('CSV spreadsheet');
  const byPerson = jsx.indexOf('>By person<');
  for (const [name, i] of [['stats', stats], ['PDF card', pdf], ['CSV card', csv], ['By person', byPerson]]) assert.ok(i > 0, name);
  assert.ok(stats < pdf && pdf < csv && csv < byPerson, 'order is stats, PDF, CSV, By person');
});
