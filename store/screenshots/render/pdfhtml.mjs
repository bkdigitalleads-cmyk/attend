// Builds the report HTML with the app's own src/report.ts from the same sample data as the screens.
import { writeFileSync } from 'node:fs';
const RealDate = Date;
const FIXED = new RealDate('2026-12-14T15:30:00').getTime();
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [FIXED])); } static now() { return FIXED; } };
globalThis.__STORE = { groups: ['Period 3 Biology'] };
const db = await import(`${process.env.HARNESS}/src/db.ts`);
const { buildReportHtml } = await import(`${process.env.REPO}/src/report.ts`);
const rep = await db.getGroupReport(1);
writeFileSync(process.argv[2], buildReportHtml(rep, { lockEnabled: false, orgName: 'Lincoln High School', leaderName: 'Ms. Rivera' }));
console.log(rep.sessions.length, 'sessions', rep.totals.length, 'people', rep.avgPct + '%');
