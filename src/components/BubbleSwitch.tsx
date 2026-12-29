import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { THEME } from '../theme';

interface BubbleSwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  activeColor?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
}

export function BubbleSwitch({
  value,
  onValueChange,
  activeColor = THEME.colors.alarms,
  size = 'md',
  disabled = false,
}: BubbleSwitchProps) {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: value ? 1 : 0,
      useNativeDriver: true,
      speed: 28,
      bounciness: 12,
    }).start();
  }, [value, anim]);

  const width = size === 'sm' ? 48 : 58;
  const height = size === 'sm' ? 28 : 34;
  const knobSize = size === 'sm' ? 18 : 22;
  const travel = width - knobSize - 10;

  const translateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, travel],
  });

  return (
    <Pressable
      onPress={() => !disabled && onValueChange(!value)}
      hitSlop={8}
      style={{
        width,
        height,
        borderRadius: 999,
        borderWidth: 2.5,
        borderColor: THEME.colors.ink,
        backgroundColor: value ? activeColor : '#e5d8b0',
        justifyContent: 'center',
        paddingHorizontal: 3,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 2,
          left: 8,
          right: 8,
          height: 4,
          borderRadius: 999,
          backgroundColor: 'rgba(255,255,255,0.45)',
        }}
      />
      <Animated.View
        style={{
          width: knobSize,
          height: knobSize,
          borderRadius: 999,
          backgroundColor: value ? THEME.colors.white : '#fff7db',
          borderWidth: 2.5,
          borderColor: THEME.colors.ink,
          transform: [{ translateX }],
        }}
      />
    </Pressable>
  );
}
