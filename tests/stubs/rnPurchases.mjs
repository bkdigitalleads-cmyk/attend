// react-native-purchases stand-in for src/trial.ts: the eligibility answer comes from
// globalThis.__eligibility ({ productId: status }); 2 means eligible, as in RevenueCat.
export const INTRO_ELIGIBILITY_STATUS = {
  INTRO_ELIGIBILITY_STATUS_UNKNOWN: 0,
  INTRO_ELIGIBILITY_STATUS_INELIGIBLE: 1,
  INTRO_ELIGIBILITY_STATUS_ELIGIBLE: 2,
};
const Purchases = {
  async checkTrialOrIntroductoryPriceEligibility(ids) {
    const map = globalThis.__eligibility ?? {};
    return Object.fromEntries(ids.map((id) => [id, { status: map[id] ?? 0 }]));
  },
};
export default Purchases;
