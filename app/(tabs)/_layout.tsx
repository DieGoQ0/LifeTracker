import { Stack } from 'expo-router';
import React from 'react';
import { THEME } from '../../src/theme';

export default function TabsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: THEME.colors.bg },
      }}
    />
  );
}
