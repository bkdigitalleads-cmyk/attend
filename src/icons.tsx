import React from 'react';
import { StyleProp, TextStyle } from 'react-native';
import Feather from '@expo/vector-icons/Feather';

/**
 * One line-icon set for the whole app (Feather, 24px grid, 2px stroke), in
 * place of emoji. @expo/vector-icons is JavaScript only: it draws with a font
 * file bundled into the app and loads it through expo-font, which Expo
 * already ships natively. No new native module.
 */
export type IconName = React.ComponentProps<typeof Feather>['name'];

// Start loading the font at launch so the first screen's icons are not blank for a frame.
Feather.loadFont().catch(() => {});

export function Icon({
  name,
  size = 20,
  color,
  style,
}: {
  name: IconName;
  size?: number;
  color: string;
  style?: StyleProp<TextStyle>;
}) {
  return <Feather name={name} size={size} color={color} style={style} accessible={false} />;
}
