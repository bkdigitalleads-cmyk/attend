/**
 * Moving from one iOS Modal to another safely. Kept free of React Native
 * imports so tests/handoff.test.mjs can check it with node --test.
 *
 * Why: iOS refuses to present a modal while another one is still being
 * presented or dismissed. React Native (0.86, Fabric) marks its modal as
 * presented before asking UIKit (RCTModalHostViewComponentView.mm,
 * ensurePresentedOnlyIfNeeded), and only calls onShow from UIKit's completion
 * block. So a refused presentation shows nothing, onShow never fires, and the
 * native view still counts itself as shown: setting visible to true again
 * does nothing until visible goes false first.
 *
 * Two pieces:
 *   createAfterDismiss - run the next step only once the closing modal has
 *                        really gone (its onDismiss), with a fallback timer so
 *                        it can never hang (onDismiss is iOS only, and is not
 *                        sent if the modal was never on screen).
 *   createShowGuard    - after asking a modal to show, wait for its onShow. If
 *                        it does not come, set visible to false (which clears
 *                        React Native's "presented" flag), wait, and try once
 *                        more. If that fails too, give up and report it closed,
 *                        so the next tap starts clean. Never stuck as shown.
 */

/** After asking a modal to close, run the next step at the latest this long after, if onDismiss has not come. */
export const DISMISS_FALLBACK_MS = 1000;
/** A slide-up sheet's onShow normally arrives after about 0.5 s; past this, the presentation was refused or missed. */
export const SHOW_TIMEOUT_MS = 2000;
/** Wait between a missed presentation and the next try. */
export const SHOW_RETRY_DELAY_MS = 600;
/** Tries before giving up (the first one plus one retry). */
export const SHOW_ATTEMPTS = 2;

export interface Timers {
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
}

export const realTimers: Timers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export interface AfterDismiss {
  /** Queue the next step. Call it, then close the modal. A second queue replaces the first. */
  queue: (next: () => void) => void;
  /** Wire to the closing Modal's onDismiss. Runs the queued step, if any, at once. */
  dismissed: () => void;
  /** Drop the queued step (the screen is going away). */
  cancel: () => void;
}

export function createAfterDismiss(timers: Timers, fallbackMs: number = DISMISS_FALLBACK_MS): AfterDismiss {
  let pending: (() => void) | null = null;
  let timer: unknown = null;

  const stopTimer = () => {
    if (timer != null) timers.clear(timer);
    timer = null;
  };
  const run = () => {
    const next = pending;
    pending = null;
    stopTimer();
    next?.();
  };

  return {
    queue(next) {
      stopTimer();
      pending = next;
      timer = timers.set(run, fallbackMs);
    },
    dismissed() {
      if (pending) run();
    },
    cancel() {
      pending = null;
      stopTimer();
    },
  };
}

export interface ShowGuard {
  /** Ask for the modal. Does nothing if it is already showing or a try is under way. */
  open: () => void;
  /** Wire to the Modal's onShow. */
  shown: () => void;
  /** Close it (also stops any retry). */
  close: () => void;
}

export function createShowGuard(
  timers: Timers,
  /** Drives the Modal's native visible prop. */
  setModalVisible: (visible: boolean) => void,
  /** Called when every try was missed; the modal is already set to not visible. */
  giveUp: () => void,
  opts: { timeoutMs?: number; retryDelayMs?: number; attempts?: number } = {}
): ShowGuard {
  const timeoutMs = opts.timeoutMs ?? SHOW_TIMEOUT_MS;
  const retryDelayMs = opts.retryDelayMs ?? SHOW_RETRY_DELAY_MS;
  const attempts = opts.attempts ?? SHOW_ATTEMPTS;
  let state: 'closed' | 'trying' | 'shown' = 'closed';
  let attempt = 0;
  let timer: unknown = null;
  /** True while the current try has the modal set to visible (not in the gap before a retry). */
  let requested = false;

  const stopTimer = () => {
    if (timer != null) timers.clear(timer);
    timer = null;
  };

  const tryShow = () => {
    attempt += 1;
    requested = true;
    setModalVisible(true);
    timer = timers.set(() => {
      timer = null;
      // No onShow: clear React Native's "presented" flag before anything else.
      requested = false;
      setModalVisible(false);
      if (attempt < attempts) {
        timer = timers.set(() => {
          timer = null;
          tryShow();
        }, retryDelayMs);
      } else {
        state = 'closed';
        giveUp();
      }
    }, timeoutMs);
  };

  return {
    open() {
      if (state !== 'closed') return;
      state = 'trying';
      attempt = 0;
      tryShow();
    },
    shown() {
      // A late onShow from a try already given up on is ignored: that try is being closed.
      if (state !== 'trying' || !requested) return;
      stopTimer();
      state = 'shown';
    },
    close() {
      stopTimer();
      state = 'closed';
      requested = false;
      setModalVisible(false);
    },
  };
}
