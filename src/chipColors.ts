/**
 * Colours of a selected roll call chip (P, A, L, E). Kept free of React Native
 * imports so tests/theme.test.mjs can check every chip in both themes.
 *
 * Rule: white text when white is at least 4.5:1 on the status colour; otherwise
 * the main button's dark ink. If neither reaches 4.5:1 (only light-mode Present,
 * #1E8E5A, 4.1:1 either way), the chip's fill is darkened in 1% steps until white
 * does. The status colour itself is unchanged everywhere else.
 */
import type { Theme } from './theme';
import type { Status } from './db';

/** The main button's dark ink (darkTheme.onAccent). */
export const CHIP_INK = '#141B2E';
const WHITE = '#FFFFFF';
export const MIN_CONTRAST = 4.5;

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2 contrast ratio of two #RRGGBB colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function darken(hex: string, pct: number): string {
  const m = 1 - pct / 100;
  return (
    '#' +
    [1, 3, 5]
      .map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * m).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function statusColor(theme: Theme, s: Status): string {
  switch (s) {
    case 'present':
      return theme.success;
    case 'late':
      return theme.warn;
    case 'absent':
      return theme.danger;
    case 'excused':
      return theme.muted;
  }
}

export interface ChipColors {
  /** Fill and border of the selected chip. */
  bg: string;
  /** Its letter. */
  fg: string;
}

export function chipColorsFor(fill: string): ChipColors {
  if (contrast(WHITE, fill) >= MIN_CONTRAST) return { bg: fill, fg: WHITE };
  if (contrast(CHIP_INK, fill) >= MIN_CONTRAST) return { bg: fill, fg: CHIP_INK };
  let bg = fill;
  for (let pct = 1; pct <= 60 && contrast(WHITE, bg) < MIN_CONTRAST; pct++) bg = darken(fill, pct);
  return { bg, fg: WHITE };
}

const cache = new Map<string, ChipColors>();

/** Selected chip colours for a status in this theme. */
export function selectedChip(theme: Theme, s: Status): ChipColors {
  const fill = statusColor(theme, s);
  let c = cache.get(fill);
  if (!c) {
    c = chipColorsFor(fill);
    cache.set(fill, c);
  }
  return c;
}
