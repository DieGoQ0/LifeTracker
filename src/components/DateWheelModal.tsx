import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { THEME } from '../theme';
import { MONTH_SHORT_ES, pad2, parseISODate, toISODate } from '../utils/dateUtils';
import { SquishyButton } from './SquishyButton';

interface DateWheelModalProps {
  visible: boolean;
  title?: string;
  value?: string | null; // YYYY-MM-DD
  onConfirm: (isoDate: string) => void;
  onClear?: () => void;
  onClose: () => void;
}

const ITEM_H = 44;

export function DateWheelModal({
  visible,
  title = '📅 Seleccionar fecha',
  value,
  onConfirm,
  onClear,
  onClose,
}: DateWheelModalProps) {
  const daysList = useMemo(() => Array.from({ length: 31 }, (_, i) => i + 1), []);
  const monthsList = useMemo(() => Array.from({ length: 12 }, (_, i) => i + 1), []);
  const yearsList = useMemo(() => {
    const start = new Date().getFullYear() - 1;
    return Array.from({ length: 12 }, (_, i) => start + i);
  }, []);

  const [day, setDay] = useState(1);
  const [month, setMonth] = useState(1);
  const [year, setYear] = useState(new Date().getFullYear());

  const dayRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const monthRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const yearRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!visible) return;
    const base = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseISODate(value) : new Date();
    const d = base.getDate();
    const m = base.getMonth() + 1;
    const y = yearsList.includes(base.getFullYear()) ? base.getFullYear() : new Date().getFullYear();

    setDay(d);
    setMonth(m);
    setYear(y);

    const timer = setTimeout(() => {
      dayRef.current?.scrollTo({ y: Math.max(0, d - 1) * ITEM_H, animated: false });
      monthRef.current?.scrollTo({ y: Math.max(0, m - 1) * ITEM_H, animated: false });
      const yIdx = Math.max(0, yearsList.indexOf(y));
      yearRef.current?.scrollTo({ y: yIdx * ITEM_H, animated: false });
    }, 80);

    return () => clearTimeout(timer);
  }, [visible, value, yearsList]);

  const clampedDay = useMemo(() => {
    const maxDay = new Date(year, month, 0).getDate();
    return Math.min(day, maxDay);
  }, [day, month, year]);

  const previewIso = toISODate(new Date(year, month - 1, clampedDay));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <View style={styles.previewPill}>
              <Text style={styles.previewText}>
                {pad2(clampedDay)} {MONTH_SHORT_ES[month - 1]} {year}
              </Text>
            </View>
          </View>

          <View style={styles.wheelsRow}>
            <View style={{ flex: 0.9, alignItems: 'center' }}>
              <Text style={styles.colLabel}>DÍA</Text>
              <View style={styles.wheelBox}>
                <View pointerEvents="none" style={styles.selectionBand} />
                <ScrollView
                  ref={dayRef}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_H}
                  decelerationRate="fast"
                  contentContainerStyle={{ paddingVertical: ITEM_H }}
                  onMomentumScrollEnd={(e) => {
                    const idx = Math.max(0, Math.min(daysList.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
                    setDay(daysList[idx]);
                  }}
                  onScrollEndDrag={(e) => {
                    const idx = Math.max(0, Math.min(daysList.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
                    setDay(daysList[idx]);
                  }}
                >
                  {daysList.map((d) => (
                    <View key={d} style={styles.wheelItem}>
                      <Text style={[styles.wheelText, day === d && styles.wheelTextActive]}>
                        {pad2(d)}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            </View>

            <View style={{ flex: 1.15, alignItems: 'center' }}>
              <Text style={styles.colLabel}>MES</Text>
              <View style={styles.wheelBox}>
                <View pointerEvents="none" style={styles.selectionBand} />
                <ScrollView
                  ref={monthRef}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_H}
                  decelerationRate="fast"
                  contentContainerStyle={{ paddingVertical: ITEM_H }}
                  onMomentumScrollEnd={(e) => {
                    const idx = Math.max(0, Math.min(monthsList.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
                    setMonth(monthsList[idx]);
                  }}
                  onScrollEndDrag={(e) => {
                    const idx = Math.max(0, Math.min(monthsList.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
                    setMonth(monthsList[idx]);
                  }}
                >
                  {monthsList.map((m) => (
                    <View key={m} style={styles.wheelItem}>
                      <Text style={[styles.wheelText, month === m && styles.wheelTextActive]}>
                        {MONTH_SHORT_ES[m - 1]}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            </View>

            <View style={{ flex: 1.15, alignItems: 'center' }}>
              <Text style={styles.colLabel}>AÑO</Text>
              <View style={styles.wheelBox}>
                <View pointerEvents="none" style={styles.selectionBand} />
                <ScrollView
                  ref={yearRef}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_H}
                  decelerationRate="fast"
                  contentContainerStyle={{ paddingVertical: ITEM_H }}
                  onMomentumScrollEnd={(e) => {
                    const idx = Math.max(0, Math.min(yearsList.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
                    setYear(yearsList[idx]);
                  }}
                  onScrollEndDrag={(e) => {
                    const idx = Math.max(0, Math.min(yearsList.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
                    setYear(yearsList[idx]);
                  }}
                >
                  {yearsList.map((y) => (
                    <View key={y} style={styles.wheelItem}>
                      <Text style={[styles.wheelText, year === y && styles.wheelTextActive]}>
                        {y}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            </View>
          </View>

          <View style={styles.actionsRow}>
            {onClear && (
              <SquishyButton
                color={THEME.colors.dangerSoft}
                depth={3}
                onPress={() => {
                  onClear();
                  onClose();
                }}
                style={{ flex: 1 }}
                contentStyle={styles.btnContent}
              >
                <Text style={styles.btnText}>Borrar</Text>
              </SquishyButton>
            )}
            <SquishyButton
              color={THEME.colors.cardAlt}
              depth={3}
              onPress={onClose}
              style={{ flex: 1 }}
              contentStyle={styles.btnContent}
            >
              <Text style={styles.btnText}>Cerrar</Text>
            </SquishyButton>
            <SquishyButton
              color={THEME.colors.tasks}
              depth={3}
              onPress={() => {
                onConfirm(previewIso);
                onClose();
              }}
              style={{ flex: 1.2 }}
              contentStyle={styles.btnContent}
            >
              <Text style={styles.btnText}>Elegir</Text>
            </SquishyButton>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(43, 30, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: THEME.colors.modal,
    borderRadius: 28,
    borderWidth: 3,
    borderBottomWidth: 7,
    borderColor: THEME.colors.ink,
    padding: 18,
  },
  header: { alignItems: 'center', marginBottom: 14, gap: 6 },
  title: { fontFamily: THEME.fonts.display, fontSize: 19, color: THEME.colors.ink },
  previewPill: {
    backgroundColor: THEME.colors.yellowBright,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  previewText: { fontFamily: THEME.fonts.heading, fontSize: 13.5, color: THEME.colors.ink },
  wheelsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  colLabel: { fontFamily: THEME.fonts.heading, fontSize: 11, color: THEME.colors.inkSoft, marginBottom: 5 },
  wheelBox: {
    width: '100%',
    height: ITEM_H * 3,
    backgroundColor: THEME.colors.white,
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    overflow: 'hidden',
  },
  selectionBand: {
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
  wheelItem: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  wheelText: { fontFamily: THEME.fonts.heading, fontSize: 15, color: THEME.colors.inkMuted },
  wheelTextActive: { fontFamily: THEME.fonts.display, fontSize: 17, color: THEME.colors.ink },
  actionsRow: { flexDirection: 'row', gap: 8 },
  btnContent: { paddingVertical: 10, alignItems: 'center' },
  btnText: { fontFamily: THEME.fonts.heading, fontSize: 13.5, color: THEME.colors.ink },
});
