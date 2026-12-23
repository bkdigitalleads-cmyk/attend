/**
 * Layout for wide screens (iPad, 1.0.12).
 *
 * The app is one column. On an iPhone the column is the screen. On an iPad the
 * column stops at CONTENT_MAX_WIDTH and sits in the middle, in portrait,
 * landscape, Split View and resized windows alike, so a row never stretches a
 * name on the left a foot away from its buttons on the right.
 *
 * Bars that carry a background (the tab bar, a screen's header, a pinned
 * bottom bar) still run edge to edge; only what is inside them is held to the
 * column. Every iPhone is narrower than the column (the widest is 440 pt), so
 * nothing changes on a phone. tests/layout.test.mjs checks both halves.
 */
export const CONTENT_MAX_WIDTH = 640;

/** Widest iPhone the app runs on, in points (iPhone Pro Max). The column must stay wider than this. */
export const WIDEST_PHONE = 440;

/** Style for anything held to the column. Safe on views that use padding; a view with a margin goes inside a Column instead. */
export const column = { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' } as const;

/** How wide the column is in a window this wide. */
export function columnWidth(windowWidth: number): number {
  return Math.min(Math.max(0, windowWidth), CONTENT_MAX_WIDTH);
}
