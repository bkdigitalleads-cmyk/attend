// src/purchases.ts stand-in for src/reviews.ts: the offering comes from globalThis.__offering.
export const getOffering = async () => globalThis.__offering ?? null;
