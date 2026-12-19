import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const STUBBED = new Set(['expo-print', 'expo-sharing', 'expo-sqlite', 'react-native']);
const STUB = new URL('./stubs/native.mjs', import.meta.url).href;
// Working stand-ins, for the checks that run src/reviews.ts.
const FAKES = {
  '@react-native-async-storage/async-storage': new URL('./stubs/storage.mjs', import.meta.url).href,
  'expo-store-review': new URL('./stubs/storeReview.mjs', import.meta.url).href,
  'react-native-purchases': new URL('./stubs/rnPurchases.mjs', import.meta.url).href,
};
const PURCHASES_FAKE = new URL('./stubs/purchases.mjs', import.meta.url).href;

export async function resolve(specifier, context, next) {
  if (STUBBED.has(specifier)) return { url: STUB, shortCircuit: true };
  if (FAKES[specifier]) return { url: FAKES[specifier], shortCircuit: true };
  // reviews.ts and trial.ts ask purchases.ts for the offering and billing; the real one needs RevenueCat.
  if (specifier === './purchases' && context.parentURL && /\/src\/(reviews|trial)\.ts$/.test(new URL(context.parentURL).pathname)) {
    return { url: PURCHASES_FAKE, shortCircuit: true };
  }
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const candidate = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(fileURLToPath(candidate))) return next(candidate.href, context);
  }
  return next(specifier, context);
}
