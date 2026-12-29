import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { THEME } from '../theme';

interface BubbleCardProps {
  children: React.ReactNode;
  color?: string;
  radius?: number;
  depth?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export function BubbleCard({
  children,
  color = THEME.colors.card,
  radius = THEME.radius.lg,
  depth = 5,
  style,
  contentStyle,
}: BubbleCardProps) {
  return (
    <View style={[{ paddingBottom: depth }, style]}>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            top: depth,
            backgroundColor: THEME.colors.ink,
            borderRadius: radius,
          },
        ]}
      />
      <View
        style={[
          {
            backgroundColor: color,
            borderRadius: radius,
            borderWidth: 2.5,
            borderColor: THEME.colors.ink,
            padding: 16,
          },
          contentStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}
