/**
 * Which rating ask a saved roll call earns. Kept free of React Native imports
 * so tests can check it with node --test. reviews.ts applies the guards (each
 * ask once ever, one per launch, never in Free mode, StoreKit decides).
 */
export type RollCallTrigger = 'rollcall' | 'rollcall10' | 'rollcall25';

/** Highest first. */
export const ROLLCALL_MOMENTS: { after: number; trigger: RollCallTrigger }[] = [
  { after: 25, trigger: 'rollcall25' },
  { after: 10, trigger: 'rollcall10' },
  { after: 1, trigger: 'rollcall' },
];

/**
 * The highest moment reached by this many saved roll calls. Only the highest
 * is tried, so someone who updates with 30 days saved is asked once (the 25th
 * moment), not three times in a row.
 */
export function rollCallReviewTrigger(savedRollCalls: number): RollCallTrigger | null {
  for (const m of ROLLCALL_MOMENTS) if (savedRollCalls >= m.after) return m.trigger;
  return null;
}
