import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { THEME } from '../theme';

interface SquishyButtonProps {
  children: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  color?: string;
  radius?: number;
  disabled?: boolean;
  glossy?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  depth?: number;
}

export function SquishyButton({
  children,
  onPress,
  onLongPress,
  color = THEME.colors.yellowBright,
  radius = THEME.radius.md,
  disabled = false,
  glossy = true,
  style,
  contentStyle,
  depth = 4,
}: SquishyButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const shiftY = useRef(new Animated.Value(0)).current;

  const handlePressIn = () => {
    if (disabled) return;
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 0.95,
        useNativeDriver: true,
        speed: 45,
        bounciness: 6,
      }),
      Animated.spring(shiftY, {
        toValue: Math.max(2, depth - 1),
        useNativeDriver: true,
        speed: 55,
        bounciness: 2,
      }),
    ]).start();
  };

  const handlePressOut = () => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 30,
        bounciness: 10,
      }),
      Animated.spring(shiftY, {
        toValue: 0,
        useNativeDriver: true,
        speed: 32,
        bounciness: 10,
      }),
    ]).start();
  };

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      onLongPress={disabled ? undefined : onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      style={[
        {
          opacity: disabled ? 0.5 : 1,
          paddingBottom: depth,
        },
        style,
      ]}
    >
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
      <Animated.View
        style={[
          {
            backgroundColor: color,
            borderRadius: radius,
            borderWidth: 2.5,
            borderColor: THEME.colors.ink,
            overflow: 'hidden',
            transform: [{ translateY: shiftY }, { scale }],
          },
          contentStyle,
        ]}
      >
        {glossy && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 3,
              left: 10,
              right: 10,
              height: 5,
              borderRadius: 999,
              backgroundColor: 'rgba(255,255,255,0.42)',
            }}
          />
        )}
        {children}
      </Animated.View>
    </Pressable>
  );
}
