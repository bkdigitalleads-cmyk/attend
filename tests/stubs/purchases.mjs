// src/purchases.ts stand-in for src/reviews.ts and src/trial.ts: the offering comes from
// globalThis.__offering; billing is available unless globalThis.__billing is false.
export const getOffering = async () => globalThis.__offering ?? null;
export const isBillingAvailable = () => globalThis.__billing ?? true;
