import React from 'react';
import { ActivityIndicator, Platform, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Theme, fonts } from './theme';
import { column } from './layout';

/**
 * For every full-screen Modal's `supportedOrientations`. A Modal turns only to
 * portrait unless told otherwise, and an iPad is as often held sideways, where
 * a portrait-only screen would open on its side. The iPhone app stays portrait.
 */
export const SCREEN_ORIENTATIONS: ('portrait' | 'portrait-upside-down' | 'landscape' | 'landscape-left' | 'landscape-right')[] =
  Platform.OS === 'ios' && Platform.isPad
    ? ['portrait', 'portrait-upside-down', 'landscape', 'landscape-left', 'landscape-right']
    : ['portrait'];

/** What the app calls the thing it runs on, for lines such as "never leave this iPhone". */
export const DEVICE_NAME = Platform.OS === 'ios' && Platform.isPad ? 'iPad' : 'iPhone';

/**
 * Holds its children to the app's column (src/layout.ts): full width on an
 * iPhone, at most CONTENT_MAX_WIDTH and centered on an iPad. `fill` is for the
 * part of a screen that takes the space left over (a list, a scroll view).
 */
export function Column({
  children,
  fill = false,
  style,
}: {
  children: React.ReactNode;
  fill?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[column, fill && styles.fill, style]}>{children}</View>;
}

export function Card({
  theme,
  children,
  style,
}: {
  theme: Theme;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * The app's main button.
 *   disabled        - drawn faded. A tap calls onDisabledPress (to say what is
 *                     missing) instead of onPress; without it the tap does nothing.
 *   busy            - a small spinner to the left of the label while work runs.
 *   done            - a check mark in place of the label (about a second after success).
 * The spinner sits outside the text line, so the button never changes size.
 */
export function PillButton({
  theme,
  label,
  onPress,
  kind = 'primary',
  disabled = false,
  onDisabledPress,
  busy = false,
  done = false,
}: {
  theme: Theme;
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'ghost';
  disabled?: boolean;
  onDisabledPress?: () => void;
  busy?: boolean;
  done?: boolean;
}) {
  const bg = kind === 'primary' ? theme.accent : 'transparent';
  const fg = kind === 'primary' ? theme.onAccent : theme.accent;
  const showDone = done && !busy;
  return (
    <Pressable
      onPress={disabled ? onDisabledPress : onPress}
      disabled={disabled && !onDisabledPress}
      accessibilityRole="button"
      accessibilityLabel={showDone ? 'Done' : label}
      accessibilityState={{ disabled, busy }}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: bg,
          borderColor: theme.accent,
          borderWidth: kind === 'ghost' ? 1 : 0,
          opacity: disabled && !busy && !showDone ? 0.5 : pressed && !disabled ? 0.85 : 1,
        },
      ]}
    >
      <View>
        {busy && (
          <View style={styles.spinnerSlot}>
            <ActivityIndicator size="small" color={fg} />
          </View>
        )}
        <Text style={[styles.pillLabel, { color: fg }]}>{showDone ? '✓' : label}</Text>
      </View>
    </Pressable>
  );
}

export function SectionTitle({ theme, children }: { theme: Theme; children: React.ReactNode }) {
  return (
    <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>{children}</Text>
  );
}

export function ProBadge({ theme }: { theme: Theme }) {
  return (
    <View style={[styles.proBadge, { backgroundColor: theme.accentSoft }]}>
      <Text style={[styles.proBadgeText, { color: theme.accent }]}>PRO</Text>
    </View>
  );
}

/** Read-only star rating (0–5). Empty stars show faintly. */
export function Stars({
  rating,
  theme,
  size = 15,
}: {
  theme: Theme;
  rating: number;
  size?: number;
}) {
  return (
    <View style={styles.starsRow} accessibilityLabel={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Text
          key={i}
          style={{
            fontSize: size,
            color: i <= rating ? theme.accent : theme.border,
          }}
        >
          ★
        </Text>
      ))}
    </View>
  );
}

/** Interactive star picker. Tapping the current single star clears it. */
export function StarPicker({
  rating,
  onChange,
  theme,
}: {
  theme: Theme;
  rating: number;
  onChange: (r: number) => void;
}) {
  return (
    <View style={styles.starPickerRow}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Pressable
          key={i}
          onPress={() => onChange(rating === i ? 0 : i)}
          hitSlop={6}
          accessibilityLabel={`Rate ${i} star${i === 1 ? '' : 's'}`}
        >
          <Text
            style={{
              fontSize: 34,
              marginRight: 6,
              color: i <= rating ? theme.accent : theme.border,
            }}
          >
            ★
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
  },
  pill: {
    borderRadius: 24,
    paddingVertical: 13,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  pillLabel: {
    fontSize: 16,
    fontWeight: fonts.weight.semibold,
  },
  spinnerSlot: {
    position: 'absolute',
    right: '100%',
    top: 0,
    bottom: 0,
    marginRight: 8,
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: fonts.weight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 20,
  },
  proBadge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  proBadgeText: {
    fontSize: 10,
    fontWeight: fonts.weight.bold,
    letterSpacing: 0.5,
  },
  starsRow: { flexDirection: 'row' },
  starPickerRow: { flexDirection: 'row', alignItems: 'center' },
});
