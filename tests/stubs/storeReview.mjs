// expo-store-review stand-in: globalThis.__review.hasAction decides, requests are counted.
const state = (globalThis.__review ??= { hasAction: true, requests: 0 });
export const hasAction = async () => state.hasAction;
export const requestReview = async () => {
  state.requests += 1;
};
