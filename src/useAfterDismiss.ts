import { useEffect, useRef } from 'react';
import { AfterDismiss, createAfterDismiss, realTimers } from './modalHandoff';

/**
 * Run the next step once a Modal has really closed: queue it, close the
 * Modal, and pass `dismissed` to that Modal's onDismiss. A fallback timer
 * runs it anyway if onDismiss never comes. See modalHandoff.ts.
 */
export function useAfterDismiss(): AfterDismiss {
  const ref = useRef<AfterDismiss | null>(null);
  if (!ref.current) ref.current = createAfterDismiss(realTimers);
  useEffect(() => () => ref.current?.cancel(), []);
  return ref.current;
}
