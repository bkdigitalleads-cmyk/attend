/**
 * Small decisions behind the first-run attendance flow (1.0.10). Kept free of
 * React Native imports so tests/rollflow.test.mjs can check them with node --test.
 */

/** Group screen: "Take attendance today" shows on both tabs once the group has an active person. */
export function canTakeAttendance(activePeople: number): boolean {
  return activePeople > 0;
}

/**
 * What "Take attendance" does, from the group screen or a row on the Groups home screen.
 *   addPeople - nobody to mark yet: go to the People tab
 *   openToday - today already has a roll call: open it (never a second one)
 *   create    - start today's roll call
 *   paywall   - free plan is at its session limit
 */
export type TakeAction = 'addPeople' | 'openToday' | 'create' | 'paywall';

export function takeAttendanceAction(o: {
  activePeople: number;
  hasToday: boolean;
  isPro: boolean;
  totalSessions: number;
  freeLimit: number;
}): TakeAction {
  if (o.activePeople <= 0) return 'addPeople';
  if (o.hasToday) return 'openToday';
  if (!o.isPro && o.totalSessions >= o.freeLimit) return 'paywall';
  return 'create';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * The line under a group's name on the Groups home screen, e.g. "14 people · 12 days · last Nov 24".
 * Days, not sessions, and no weekday or year, so it fits on one line on a 6.1 inch iPhone.
 */
export function groupRowMeta(people: number, days: number, lastIso: string | null): string {
  const parts = [`${people} ${people === 1 ? 'person' : 'people'}`, `${days} ${days === 1 ? 'day' : 'days'}`];
  if (lastIso) {
    const [, m, d] = lastIso.split('-').map(Number);
    if (m >= 1 && m <= 12 && d >= 1) parts.push(`last ${MONTHS[m - 1]} ${d}`);
  }
  return parts.join(' · ');
}

/** Label of the button on a Groups home row. */
export function homeRowButtonLabel(activePeople: number): 'Take attendance' | 'Add people' {
  return activePeople > 0 ? 'Take attendance' : 'Add people';
}

export interface StatusCounts {
  present: number;
  late: number;
  absent: number;
  excused: number;
}

/**
 * The line shown on the group screen after "Save attendance".
 * Present counts Late too, the same as the "x/y present" on each day in the
 * list and the attendance percent in the report: a late arrival was there.
 */
export function savedMessage(c: StatusCounts): string {
  const total = c.present + c.late + c.absent + c.excused;
  if (total === 0) return 'Saved.';
  return `Saved. ${c.present + c.late} of ${total} present.`;
}

/** Report, By person: plain words, only the non-zero counts, e.g. "3 present, 1 late". */
export function personCountsText(t: StatusCounts): string {
  const parts: string[] = [];
  if (t.present) parts.push(`${t.present} present`);
  if (t.late) parts.push(`${t.late} late`);
  if (t.absent) parts.push(`${t.absent} absent`);
  if (t.excused) parts.push(`${t.excused} excused`);
  return parts.length ? parts.join(', ') : 'Not marked yet';
}

export const ROLL_TIP = 'Everyone starts present. Tap A, L or E to change someone.';

/**
 * The one-line tip under the counts: only on an install's first roll call,
 * until the first "Save attendance". sessionCount includes the roll call being
 * opened, so anyone who already has other days on this iPhone (an update from
 * an earlier version, or a second day) never sees it.
 */
export function shouldShowRollTip(tipDone: boolean, sessionCount: number): boolean {
  return !tipDone && sessionCount <= 1;
}
