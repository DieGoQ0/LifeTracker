import React, { useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { THEME } from '../theme';
import { pad2 } from '../utils/dateUtils';

interface TimeWheelPickerProps {
  hour: number;
  minute: number;
  onChangeHour: (h: number) => void;
  onChangeMinute: (m: number) => void;
  syncKey: string | number;
}

const ITEM_H = 44;

export function TimeWheelPicker({
  hour,
  minute,
  onChangeHour,
  onChangeMinute,
  syncKey,
}: TimeWheelPickerProps) {
  const hoursList = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  const minutesList = useMemo(() => Array.from({ length: 60 }, (_, i) => i), []);

  const hourRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const minuteRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      hourRef.current?.scrollTo({ y: Math.max(0, hour) * ITEM_H, animated: false });
      minuteRef.current?.scrollTo({ y: Math.max(0, minute) * ITEM_H, animated: false });
    }, 90);
    return () => clearTimeout(t);
  }, [syncKey]);

  return (
    <View style={styles.row}>
      <View style={styles.col}>
        <Text style={styles.label}>HORA</Text>
        <View style={styles.wheelBox}>
          <View pointerEvents="none" style={styles.band} />
          <ScrollView
            ref={hourRef}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
            snapToInterval={ITEM_H}
            decelerationRate="fast"
            contentContainerStyle={{ paddingVertical: ITEM_H }}
            onMomentumScrollEnd={(e) => {
              const idx = Math.max(0, Math.min(23, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
              onChangeHour(hoursList[idx]);
            }}
            onScrollEndDrag={(e) => {
              const idx = Math.max(0, Math.min(23, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
              onChangeHour(hoursList[idx]);
            }}
          >
            {hoursList.map((h) => (
              <View key={h} style={styles.item}>
                <Text style={[styles.text, hour === h && styles.textActive]}>
                  {pad2(h)}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>

      <Text style={styles.colon}>:</Text>

      <View style={styles.col}>
        <Text style={styles.label}>MINUTO</Text>
        <View style={styles.wheelBox}>
          <View pointerEvents="none" style={styles.band} />
          <ScrollView
            ref={minuteRef}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
            snapToInterval={ITEM_H}
            decelerationRate="fast"
            contentContainerStyle={{ paddingVertical: ITEM_H }}
            onMomentumScrollEnd={(e) => {
              const idx = Math.max(0, Math.min(59, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
              onChangeMinute(minutesList[idx]);
            }}
            onScrollEndDrag={(e) => {
              const idx = Math.max(0, Math.min(59, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
              onChangeMinute(minutesList[idx]);
            }}
          >
            {minutesList.map((m) => (
              <View key={m} style={styles.item}>
                <Text style={[styles.text, minute === m && styles.textActive]}>
                  {pad2(m)}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
  },
  col: {
    width: 96,
    alignItems: 'center',
  },
  label: {
    fontFamily: THEME.fonts.heading,
    fontSize: 10.5,
    color: THEME.colors.inkSoft,
    marginBottom: 4,
  },
  wheelBox: {
    width: '100%',
    height: ITEM_H * 3,
    backgroundColor: THEME.colors.white,
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    overflow: 'hidden',
  },
  band: {
    position: 'absolute',
    top: ITEM_H,
    left: 4,
    right: 4,
    height: ITEM_H,
    borderRadius: 12,
    backgroundColor: THEME.colors.yellowSoft,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
  },
  item: {
    height: ITEM_H,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontFamily: THEME.fonts.heading,
    fontSize: 20,
    color: THEME.colors.inkMuted,
  },
  textActive: {
    fontFamily: THEME.fonts.display,
    fontSize: 26,
    color: THEME.colors.ink,
  },
  colon: {
    fontFamily: THEME.fonts.display,
    fontSize: 32,
    color: THEME.colors.ink,
    marginTop: 18,
  },
});
