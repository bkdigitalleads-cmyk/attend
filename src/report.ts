/**
 * Attendance report PDF, generated on-device with expo-print.
 * Page 1: summary per person (present / absent / late / excused / %).
 * Page 2+: the register grid, people down the side, sessions across the top,
 * P / A / L / E in each cell. Styled like the sign-in sheet a school office,
 * league, or church already knows how to read.
 */
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getGroupReport, STATUS_SHORT, prettyDate, type GroupReport } from './db';
import type { Settings } from './state';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const DEFAULTS: Settings = { lockEnabled: false, orgName: '', leaderName: '' };

async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem('attend.settings.v1');
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    // fall through
  }
  return { ...DEFAULTS };
}

/**
 * People per register table. With a header row and the Register heading this is
 * about 480 px, inside one landscape letter page (612 pt less margins), so a table
 * can always be moved whole to the next page.
 */
export const REGISTER_ROWS = 20;

function shortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${m}/${d}`;
}

export function buildReportHtml(rep: GroupReport, settings: Settings): string {
  const today = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const range =
    rep.sessions.length > 0
      ? `${prettyDate(rep.sessions[0].date)} to ${prettyDate(rep.sessions[rep.sessions.length - 1].date)}`
      : 'No sessions yet';

  const summaryRows = rep.totals
    .map(
      (t) => `
    <tr>
      <td>${esc(t.person.name)}${t.person.active ? '' : ' <span class="inactive">(inactive)</span>'}</td>
      <td class="num">${t.present}</td>
      <td class="num">${t.late}</td>
      <td class="num">${t.absent}</td>
      <td class="num">${t.excused}</td>
      <td class="num"><b>${t.pct}%</b></td>
    </tr>`
    )
    .join('');

  // Register grid, chunked so wide groups still fit on landscape letter: at most
  // PER_PAGE dates across and REGISTER_ROWS people down per table. Every table has
  // its own header row and is kept whole on one page (.block), so a page never
  // starts with rows and no dates. WebKit, which prints the PDF on iOS, does not
  // repeat a table header on a new page by itself.
  const PER_PAGE = 18;
  const chunks: typeof rep.sessions[] = [];
  for (let i = 0; i < rep.sessions.length; i += PER_PAGE) {
    chunks.push(rep.sessions.slice(i, i + PER_PAGE));
  }
  const rowChunks: typeof rep.totals[] = [];
  for (let i = 0; i < Math.max(rep.totals.length, 1); i += REGISTER_ROWS) {
    rowChunks.push(rep.totals.slice(i, i + REGISTER_ROWS));
  }
  const grids = chunks
    .flatMap((sess) => {
      const head = sess.map((s) => `<th class="d">${shortDate(s.date)}</th>`).join('');
      return rowChunks.map((rows) => {
        const body = rows
          .map((t) => {
            const cells = sess
              .map((s) => {
                const st = rep.marks[s.id]?.[t.person.id];
                return `<td class="c ${st ?? 'none'}">${st ? STATUS_SHORT[st] : '·'}</td>`;
              })
              .join('');
            return `<tr><td class="n">${esc(t.person.name)}</td>${cells}</tr>`;
          })
          .join('');
        return `<table class="grid"><thead><tr><th class="n">Name</th>${head}</tr></thead><tbody>${body}</tbody></table>`;
      });
    })
    // The Register heading stays on the page of the first table.
    .map((table, i) => `<div class="block">${i === 0 ? '<h2>Register</h2>' : ''}${table}</div>`)
    .join('');

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<style>
  @page { size: letter landscape; margin: 28px; }
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #141b2e; margin: 0; }
  h1 { font-size: 20px; margin: 0 0 2px; }
  .sub { color: #4e5872; font-size: 12px; margin-bottom: 10px; }
  .summary { display: flex; gap: 10px; margin: 10px 0 12px; }
  .box { flex: 1; background: #eef1f8; border: 1px solid #d9deea; border-radius: 8px; padding: 8px 12px; }
  .box .v { font-size: 18px; font-weight: 700; }
  .box .l { font-size: 10px; color: #4e5872; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .4px; color: #4e5872; border-bottom: 2px solid #1f3a93; padding: 4px 6px; }
  td { border-bottom: 1px solid #e2e6f0; padding: 5px 6px; font-size: 11px; }
  td.num, th.num { text-align: right; white-space: nowrap; }
  .inactive { color: #8b94ab; font-size: 10px; }
  h2 { font-size: 13px; margin: 18px 0 2px; color: #1f3a93; }
  .block { page-break-inside: avoid; break-inside: avoid; }
  .grid { page-break-inside: auto; }
  .grid th.d, .grid td.c { text-align: center; width: 34px; font-size: 10px; padding: 4px 2px; }
  .grid td.n, .grid th.n { width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .grid td.present { color: #1e8e5a; font-weight: 700; }
  .grid td.late { color: #d08a0b; font-weight: 700; }
  .grid td.absent { color: #c0392b; font-weight: 700; }
  .grid td.excused { color: #4e5872; }
  .grid td.none { color: #c3c9d9; }
  .legend { font-size: 10px; color: #4e5872; margin-top: 6px; }
  .sig { display: flex; gap: 40px; margin-top: 30px; width: 60%; }
  .sig div { flex: 1; border-top: 1px solid #141b2e; padding-top: 4px; font-size: 10px; color: #4e5872; }
  .footer { margin-top: 18px; color: #8b94ab; font-size: 9px; text-align: center; }
</style></head>
<body>
  <h1>Attendance Report: ${esc(rep.group.name)}${rep.group.detail ? ` <span style="font-weight:400;color:#4e5872">· ${esc(rep.group.detail)}</span>` : ''}</h1>
  <div class="sub">${settings.orgName ? esc(settings.orgName) + ' · ' : ''}${range} · Generated ${today}</div>
  <div class="summary">
    <div class="box"><div class="v">${rep.sessions.length}</div><div class="l">sessions</div></div>
    <div class="box"><div class="v">${rep.totals.length}</div><div class="l">people</div></div>
    <div class="box"><div class="v">${rep.avgPct}%</div><div class="l">average attendance</div></div>
  </div>
  <table>
    <tr><th>Name</th><th class="num">Present</th><th class="num">Late</th><th class="num">Absent</th><th class="num">Excused</th><th class="num">Attendance</th></tr>
    ${summaryRows}
  </table>
  ${rep.sessions.length > 0 ? `${grids}<div class="legend">P present · L late · A absent · E excused · dot means not marked</div>` : ''}
  <div class="sig">
    <div>${settings.leaderName ? esc(settings.leaderName) + ', ' : ''}Teacher / coach signature</div>
    <div>Date</div>
  </div>
  <div class="footer">Recorded with Attendance Tracker: Check In for iPhone. All data stays on the device.</div>
</body></html>`;
}

/**
 * The free-user preview: the exact HTML buildReportHtml makes, plus a
 * diagonal "Preview" mark once per page height (letter landscape, 792 x 612)
 * drawn on top of the content, and CSS that turns off text selection and the
 * long-press menu. Shown in a WebView with JavaScript off (ReportPreview.tsx);
 * nothing here can print, share or save.
 */
export const PREVIEW_PAGE = { width: 792, height: 612 };

// Corner to corner: the angle of the page's diagonal, text wide enough to reach both corners.
const PREVIEW_ANGLE = -Math.round((Math.atan2(PREVIEW_PAGE.height, PREVIEW_PAGE.width) * 1800) / Math.PI) / 10;
const PREVIEW_MARK_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${PREVIEW_PAGE.width}" height="${PREVIEW_PAGE.height}">` +
  `<text x="${PREVIEW_PAGE.width / 2}" y="${PREVIEW_PAGE.height / 2}" transform="rotate(${PREVIEW_ANGLE} ${PREVIEW_PAGE.width / 2} ${PREVIEW_PAGE.height / 2})"` +
  ` text-anchor="middle" dominant-baseline="middle" font-family="-apple-system, Helvetica, Arial, sans-serif"` +
  ` font-size="185" font-weight="800" letter-spacing="8" fill="#1f3a93" fill-opacity="0.17"` +
  ` stroke="#1f3a93" stroke-opacity="0.3" stroke-width="2">Preview</text></svg>`;

const PREVIEW_HEAD = `<meta name="viewport" content="width=${PREVIEW_PAGE.width + 24}, user-scalable=yes, maximum-scale=4" />
<style>
  html { background: #dfe3ec; }
  body { position: relative; box-sizing: border-box; width: ${PREVIEW_PAGE.width}px; min-height: ${PREVIEW_PAGE.height}px; margin: 12px auto; padding: 28px; background: #fff; box-shadow: 0 1px 6px rgba(20, 27, 46, .18); }
  * { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .preview-mark { position: absolute; top: 0; left: 0; right: 0; bottom: 0; z-index: 10; pointer-events: none;
    background-image: url("data:image/svg+xml,${encodeURIComponent(PREVIEW_MARK_SVG)}");
    background-repeat: repeat-y; background-size: ${PREVIEW_PAGE.width}px ${PREVIEW_PAGE.height}px; }
</style>
`;

export function buildPreviewHtml(reportHtml: string): string {
  // User text in the report is escaped, so the first </head> and </body> are the document's own.
  return reportHtml
    .replace('</head>', `${PREVIEW_HEAD}</head>`)
    .replace('</body>', '<div class="preview-mark" aria-hidden="true"></div>\n</body>');
}

export async function generateAndSharePdf(groupId: number): Promise<void> {
  const rep = await getGroupReport(groupId);
  if (!rep) throw new Error('Group not found');
  const settings = await loadSettings();
  const html = buildReportHtml(rep, settings);
  const { uri } = await Print.printToFileAsync({ html, width: 792, height: 612 });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Attendance report',
      UTI: 'com.adobe.pdf',
    });
  }
}
