import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const STUBBED = new Set([
  'expo-print',
  'expo-sharing',
  'expo-sqlite',
  '@react-native-async-storage/async-storage',
  'react-native',
]);
const STUB = new URL('./stubs/native.mjs', import.meta.url).href;

export async function resolve(specifier, context, next) {
  if (STUBBED.has(specifier)) return { url: STUB, shortCircuit: true };
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const candidate = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(fileURLToPath(candidate))) return next(candidate.href, context);
  }
  return next(specifier, context);
}
