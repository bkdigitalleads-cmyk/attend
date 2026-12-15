/**
 * Small feedback helpers shared by the screens:
 *   useHint  - one short line next to a button that can't do anything yet
 *   useShake - a short side-to-side shake plus the app's haptic, for a
 *              required field left empty; no shake when Reduce Motion is on
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Theme, fonts } from './theme';

/** How long a hint stays on screen. */
const HINT_MS = 2600;

export interface Hint {
  text: string | null;
  show: (message: string) => void;
}

export function useHint(): Hint {
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const show = useCallback((message: string) => {
    setText(message);
    // VoiceOver reads it out, since the line appears away from the focused button.
    AccessibilityInfo.announceForAccessibility(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setText(null), HINT_MS);
  }, []);

  return { text, show };
}

/** Renders the hint line, or nothing when there is no hint. */
export function HintLine({ hint, theme, style }: { hint: Hint; theme: Theme; style?: StyleProp<TextStyle> }) {
  if (!hint.text) return null;
  return (
    <Text style={[styles.hint, { color: theme.danger }, style]} accessibilityLiveRegion="polite">
      {hint.text}
    </Text>
  );
}

/** The haptic the roll call already uses for a tap. */
export function tapHaptic(): void {
  Haptics.selectionAsync().catch(() => {});
}

export function useShake() {
  const x = useRef(new Animated.Value(0)).current;

  const shake = useCallback(() => {
    tapHaptic();
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (reduce) return;
        x.setValue(0);
        Animated.sequence(
          [9, -9, 6, -6, 3, 0].map((toValue) =>
            Animated.timing(x, { toValue, duration: 45, useNativeDriver: true })
          )
        ).start();
      })
      .catch(() => {});
  }, [x]);

  return { style: { transform: [{ translateX: x }] }, shake };
}

const styles = StyleSheet.create({
  hint: { fontSize: 13, fontWeight: fonts.weight.semibold },
});
