/**
 * What a tap on a Report export button does. Kept free of React Native
 * imports so tests/gating.test.ts can check it with node --test.
 *   export   - make the file and open the share sheet (Pro only)
 *   preview  - show the watermarked, read-only preview of the real report
 *   paywall  - open the upgrade screen
 *   empty    - "Nothing to export yet" (Pro, no sessions)
 */
export type ExportAction = 'export' | 'preview' | 'paywall' | 'empty';

/** PDF: free users with sessions see the preview; free users without sessions get the upgrade screen, as before. */
export function pdfTapAction(isPro: boolean, sessionCount: number): ExportAction {
  if (!isPro) return sessionCount > 0 ? 'preview' : 'paywall';
  return sessionCount > 0 ? 'export' : 'empty';
}

/** CSV: unchanged. Free users get the upgrade screen. */
export function csvTapAction(isPro: boolean, sessionCount: number): ExportAction {
  if (!isPro) return 'paywall';
  return sessionCount > 0 ? 'export' : 'empty';
}
