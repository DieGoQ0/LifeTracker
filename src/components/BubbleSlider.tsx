import React, { useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, PanResponder, StyleSheet, View } from 'react-native';
import { THEME } from '../theme';

interface BubbleSliderProps {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (val: number) => void;
  fillColor?: string;
  showTicks?: boolean;
  disabled?: boolean;
}

export function BubbleSlider({
  min,
  max,
  step = 1,
  value,
  onChange,
  fillColor = THEME.colors.alarms,
  showTicks = false,
  disabled = false,
}: BubbleSliderProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const trackWidthRef = useRef(0);

  const clampSnap = (raw: number) => {
    const clamped = Math.max(min, Math.min(max, raw));
    const snapped = Math.round((clamped - min) / step) * step + min;
    return Math.max(min, Math.min(max, Math.round(snapped * 100) / 100));
  };

  const updateFromX = (x: number) => {
    if (disabled) return;
    const w = trackWidthRef.current;
    if (w <= 0) return;
    const ratio = Math.max(0, Math.min(1, x / w));
    const next = clampSnap(min + ratio * (max - min));
    onChange(next);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled,
        onMoveShouldSetPanResponder: () => !disabled,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          updateFromX(evt.nativeEvent.locationX);
        },
        onPanResponderMove: (evt) => {
          updateFromX(evt.nativeEvent.locationX);
        },
      }),
    [min, max, step, disabled, onChange]
  );

  const ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const thumbSize = 26;
  const thumbLeft = trackWidth > 0 ? ratio * Math.max(0, trackWidth - thumbSize) : 0;

  const ticks = useMemo(() => {
    if (!showTicks || max - min > 12 || step <= 0) return [];
    const arr: number[] = [];
    for (let v = min; v <= max; v += step) arr.push(v);
    return arr;
  }, [showTicks, min, max, step]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    trackWidthRef.current = w;
    setTrackWidth(w);
  };

  return (
    <View
      onLayout={onLayout}
      {...panResponder.panHandlers}
      style={[styles.container, disabled && { opacity: 0.45 }]}
    >
      <View pointerEvents="none" style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${ratio * 100}%`,
              backgroundColor: fillColor,
            },
          ]}
        />
        {ticks.length > 2 && (
          <View style={styles.ticksRow}>
            {ticks.map((t) => (
              <View
                key={t}
                style={[
                  styles.tick,
                  t <= value && { backgroundColor: THEME.colors.ink },
                ]}
              />
            ))}
          </View>
        )}
      </View>

      <View
        pointerEvents="none"
        style={[
          styles.thumb,
          {
            left: thumbLeft,
            width: thumbSize,
            height: thumbSize,
            borderRadius: thumbSize / 2,
          },
        ]}
      >
        <View style={styles.thumbShine} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 34,
    justifyContent: 'center',
    width: '100%',
  },
  track: {
    height: 14,
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.white,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  ticksRow: {
    position: 'absolute',
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tick: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(43,30,0,0.22)',
  },
  thumb: {
    position: 'absolute',
    backgroundColor: THEME.colors.yellowBright,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 3,
  },
  thumbShine: {
    width: 10,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
});
