/**
 * One short line for each button that can't do anything yet, shown next to
 * the button when it is tapped. Kept free of React Native imports so
 * tests/hints.test.ts can check them with node --test.
 */
export const HINTS = {
  /** Groups > New group > Save, and Group > Edit group > Save, with no group name. */
  groupName: 'Name the group first.',
  /** Group > People > Add, with the name box empty. */
  addPerson: 'Type a name first.',
  /** Group > People > Edit person > Save, with the name box empty. */
  personName: 'Add a name first.',
  /** Group > People > Paste roster > Add, with no names pasted. */
  pasteRoster: 'Paste at least one name first.',
  /** Roll call > next-day arrow, when the session is already dated today. */
  pastToday: 'A session can’t be moved past today.',
  /** Report > Create PDF or Export CSV, while an export is still running. */
  exportBusy: 'Wait for the current export to finish.',
  /** Settings > Restore purchases, while a restore is still running. */
  restoreBusy: 'Still checking your purchases.',
  /** Upgrade screen > Continue, with no plan selected. */
  pickPlan: 'Pick a plan first.',
} as const;

export type HintKey = keyof typeof HINTS;

/** The hint for a required text field, or null when it has something in it. */
export function requiredHint(value: string, key: HintKey): string | null {
  return value.trim() ? null : HINTS[key];
}

/** Roll call's next-day arrow: null when the session can still move forward a day. */
export function nextDayHint(sessionDate: string, today: string): string | null {
  return sessionDate < today ? null : HINTS.pastToday;
}
