import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BUILT_IN_TONES, getToneName, playTonePreview, stopTonePreview } from '../sounds';
import { THEME } from '../theme';
import { AlarmGroup, AlarmSlot, AppSettings, CustomTone } from '../types';
import {
  DAY_LETTER_MONDAY,
  formatCountdownToSlot,
  formatRepeatDays,
  formatTime,
  generateAlarmSlots,
  getTimeWindowForHour,
  makeId,
  TIME_WINDOWS,
  TimeWindowKey,
} from '../utils/dateUtils';
import { MATH_LEVEL_META } from '../utils/mathChallenge';
import { BubbleCard } from './BubbleCard';
import { BubbleDialog } from './BubbleDialog';
import { BubbleSlider } from './BubbleSlider';
import { BubbleSwitch } from './BubbleSwitch';
import { SquishyButton } from './SquishyButton';
import { TimeWheelPicker } from './TimeWheelPicker';

interface AlarmsTabProps {
  alarms: AlarmGroup[];
  settings: AppSettings;
  customTones: CustomTone[];
  onChangeAlarms: (next: AlarmGroup[]) => void;
  onAddCustomTone: (tone: CustomTone) => void;
  onDeleteCustomTone: (toneId: string) => void;
  onTestAlarm: (group: AlarmGroup, slotId: string) => void;
}

const INTERVAL_OPTIONS = [3, 5, 10, 15, 20, 30];
const QUICK_PRESETS = [
  { label: '1 min', minutes: 1 },
  { label: '5 min', minutes: 5 },
  { label: '10 min', minutes: 10 },
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '1 hora', minutes: 60 },
];

function formatQuickDelta(totalMin: number): string {
  if (totalMin < 60) return `+ ${totalMin}m`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m === 0 ? `+ ${h}h` : `+ ${h}h ${m}m`;
}

export function AlarmsTab({
  alarms,
  settings,
  customTones,
  onChangeAlarms,
  onAddCustomTone,
  onDeleteCustomTone,
  onTestAlarm,
}: AlarmsTabProps) {
  const [collapsedWindows, setCollapsedWindows] = useState<Record<TimeWindowKey, boolean>>({
    dawn: true,
    morning: true,
    afternoon: true,
    night: true,
  });

  // Modal Crear / Editar Alarma
  const [modalVisible, setModalVisible] = useState(false);
  const [wheelSyncKey, setWheelSyncKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [baseHour, setBaseHour] = useState(7);
  const [baseMinute, setBaseMinute] = useState(30);
  const [count, setCount] = useState(1);
  const [intervalMinutes, setIntervalMinutes] = useState(5);
  const [repeatDays, setRepeatDays] = useState<number[]>([]);
  const [heavySleeper, setHeavySleeper] = useState(false);
  const [deleteAfterRing, setDeleteAfterRing] = useState(false);
  const [volume, setVolume] = useState(80);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [toneId, setToneId] = useState('clasico');
  const [toneName, setToneName] = useState('Clásico');
  const [toneUri, setToneUri] = useState<string | null>(null);
  const [slotConfigs, setSlotConfigs] = useState<
    { mathEnabled: boolean; mathLevel: number; mathCount: number }[]
  >([{ mathEnabled: false, mathLevel: 3, mathCount: 2 }]);
  const [selectedSlotIdx, setSelectedSlotIdx] = useState(0);

  // Modal Selector de Tonos
  const [toneModalVisible, setToneModalVisible] = useState(false);

  // Modal Alarma Rápida
  const [quickVisible, setQuickVisible] = useState(false);
  const [quickMinutes, setQuickMinutes] = useState(0);
  const [quickVolume, setQuickVolume] = useState(0); // Predeterminado quitado
  const [quickVibration, setQuickVibration] = useState(true); // Predeterminado puesta

  // Diálogo estilo chicle
  const [dialog, setDialog] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const { activeGroups, inactiveByWindow } = useMemo(() => {
    const active: AlarmGroup[] = [];
    const byWindow: Record<TimeWindowKey, AlarmGroup[]> = {
      dawn: [],
      morning: [],
      afternoon: [],
      night: [],
    };
    const sorted = [...alarms].sort(
      (a, b) => a.baseHour * 60 + a.baseMinute - (b.baseHour * 60 + b.baseMinute)
    );
    sorted.forEach((g) => {
      if (g.isQuick || g.slots.some((s) => s.enabled)) active.push(g);
      else byWindow[getTimeWindowForHour(g.baseHour)].push(g);
    });
    return { activeGroups: active, inactiveByWindow: byWindow };
  }, [alarms]);

  const previewSlots = useMemo(() => {
    const base = generateAlarmSlots(baseHour, baseMinute, count, intervalMinutes, true);
    return base.map((s, idx) => {
      const cfg = slotConfigs[idx] || { mathEnabled: false, mathLevel: 3, mathCount: 2 };
      return { ...s, ...cfg };
    });
  }, [baseHour, baseMinute, count, intervalMinutes, slotConfigs]);

  const ensureSlotConfigsLength = (nextCount: number) => {
    setSlotConfigs((prev) => {
      const arr = [...prev];
      while (arr.length < nextCount) {
        const last = arr[arr.length - 1] || { mathEnabled: false, mathLevel: 3, mathCount: 2 };
        arr.push({ ...last });
      }
      return arr.slice(0, nextCount);
    });
    setSelectedSlotIdx((idx) => Math.min(idx, Math.max(0, nextCount - 1)));
  };

  const openCreateModal = () => {
    const now = new Date();
    const nextMin = Math.ceil((now.getMinutes() + 1) / 5) * 5;
    let h = now.getHours();
    let m = nextMin;
    if (m >= 60) {
      m = 0;
      h = (h + 1) % 24;
    }
    setEditingId(null);
    setLabel('');
    setBaseHour(h);
    setBaseMinute(m);
    setCount(1);
    setIntervalMinutes(5);
    setRepeatDays([]);
    setHeavySleeper(false);
    setDeleteAfterRing(false);
    setVolume(80);
    setVibrationEnabled(true);
    setToneId('clasico');
    setToneName('Clásico');
    setToneUri(null);
    setSlotConfigs([{ mathEnabled: false, mathLevel: 3, mathCount: 2 }]);
    setSelectedSlotIdx(0);
    setWheelSyncKey((k) => k + 1);
    setModalVisible(true);
  };

  const openEditModal = (g: AlarmGroup) => {
    if (g.isQuick) return;
    setEditingId(g.id);
    setLabel(g.label);
    setBaseHour(g.baseHour);
    setBaseMinute(g.baseMinute);
    setCount(g.slots.length);
    setIntervalMinutes(g.intervalMinutes);
    setRepeatDays([...g.repeatDays]);
    setHeavySleeper(g.heavySleeper);
    setDeleteAfterRing(g.deleteAfterRing);
    setVolume(g.volume);
    setVibrationEnabled(g.vibrationEnabled);
    setToneId(g.toneId || 'clasico');
    setToneName(getToneName(g.toneId, customTones, g.toneName));
    setToneUri(g.toneUri || null);
    setSlotConfigs(
      g.slots.map((s) => ({
        mathEnabled: !!s.mathEnabled,
        mathLevel: s.mathLevel || 3,
        mathCount: s.mathCount || 2,
      }))
    );
    setSelectedSlotIdx(0);
    setWheelSyncKey((k) => k + 1);
    setModalVisible(true);
  };

  const buildCurrentDraftGroup = (): AlarmGroup => {
    const existing = editingId ? alarms.find((a) => a.id === editingId) : undefined;
    const slots: AlarmSlot[] = previewSlots.map((s, idx) => ({
      id: existing?.slots[idx]?.id || s.id,
      hour: s.hour,
      minute: s.minute,
      enabled: existing?.slots[idx]?.enabled ?? true,
      mathEnabled: s.mathEnabled,
      mathLevel: s.mathLevel,
      mathCount: s.mathCount,
    }));
    return {
      id: editingId || makeId('alarm'),
      label: label.trim(),
      baseHour,
      baseMinute,
      count: slots.length,
      intervalMinutes,
      repeatDays,
      slots,
      heavySleeper,
      deleteAfterRing,
      isQuick: false,
      volume,
      vibrationEnabled,
      toneId,
      toneName,
      toneUri,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
  };

  const handleSaveAlarm = () => {
    stopTonePreview();
    const draft = buildCurrentDraftGroup();
    if (editingId) {
      onChangeAlarms(alarms.map((g) => (g.id === editingId ? draft : g)));
    } else {
      onChangeAlarms([...alarms, draft]);
    }
    setModalVisible(false);
  };

  const handleSaveQuickAlarm = () => {
    if (quickMinutes <= 0) return;
    const target = new Date(Date.now() + quickMinutes * 60000);
    const h = target.getHours();
    const m = target.getMinutes();
    const quickGroup: AlarmGroup = {
      id: makeId('quick'),
      label: `Alarma rápida (${formatQuickDelta(quickMinutes).replace('+ ', '')})`,
      baseHour: h,
      baseMinute: m,
      count: 1,
      intervalMinutes: 5,
      repeatDays: [],
      slots: [
        {
          id: makeId('qslot'),
          hour: h,
          minute: m,
          enabled: true,
          mathEnabled: false,
          mathLevel: 2,
          mathCount: 1,
        },
      ],
      heavySleeper: false,
      deleteAfterRing: true,
      isQuick: true,
      volume: quickVolume,
      vibrationEnabled: quickVibration,
      toneId: 'clasico',
      toneName: 'Clásico',
      toneUri: null,
      createdAt: new Date().toISOString(),
    };
    onChangeAlarms([...alarms, quickGroup]);
    setQuickVisible(false);
  };

  const handlePickMp3Tone = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const asset = res.assets[0];
      const cleanName = (asset.name || 'Tono MP3').replace(/\.[^/.]+$/, '');
      const newTone: CustomTone = {
        id: makeId('tone'),
        name: cleanName,
        uri: asset.uri,
      };
      onAddCustomTone(newTone);
      setToneId(newTone.id);
      setToneName(newTone.name);
      setToneUri(newTone.uri);
      playTonePreview(newTone.id, newTone.uri, Math.max(volume, 40));
    } catch {
      setDialog({
        title: 'Error al cargar audio',
        message: 'No se pudo abrir el archivo de audio seleccionado.',
        confirmLabel: 'Entendido',
        onConfirm: () => setDialog(null),
      });
    }
  };

  const toggleSlot = (groupId: string, slotId: string, enabled: boolean) => {
    onChangeAlarms(
      alarms.map((g) => {
        if (g.id !== groupId) return g;
        return {
          ...g,
          slots: g.slots.map((s) => (s.id === slotId ? { ...s, enabled } : s)),
        };
      })
    );
  };

  const setGroupAll = (groupId: string, enabled: boolean) => {
    onChangeAlarms(
      alarms.map((g) => {
        if (g.id !== groupId) return g;
        return { ...g, slots: g.slots.map((s) => ({ ...s, enabled })) };
      })
    );
  };

  const updateSelectedSlotMath = (
    patch: Partial<{ mathEnabled: boolean; mathLevel: number; mathCount: number }>
  ) => {
    setSlotConfigs((prev) =>
      prev.map((cfg, idx) => (idx === selectedSlotIdx ? { ...cfg, ...patch } : cfg))
    );
  };

  const copySelectedMathToAll = () => {
    const src = slotConfigs[selectedSlotIdx];
    if (!src) return;
    setSlotConfigs((prev) => prev.map(() => ({ ...src })));
  };

  const renderAlarmCard = (group: AlarmGroup, isInactiveSection: boolean) => {
    const activeSlotsCount = group.slots.filter((s) => s.enabled).length;
    const isMulti = group.slots.length > 1;
    const firstSlot = group.slots[0];
    const lastSlot = group.slots[group.slots.length - 1];
    const allowMasterOff = settings.allowGroupMasterOff && !group.heavySleeper;

    if (group.isQuick) {
      return (
        <BubbleCard
          key={group.id}
          color={THEME.colors.yellowSoft}
          depth={4}
          style={{ marginBottom: 12 }}
          contentStyle={{ padding: 14 }}
        >
          <View style={styles.cardHeader}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.bigTime}>
                {formatTime(firstSlot.hour, firstSlot.minute)}
              </Text>
              <Text style={styles.alarmLabel}>⚡ {group.label || 'Alarma rápida'}</Text>
              <Text style={styles.alarmMeta}>
                {formatCountdownToSlot(firstSlot.hour, firstSlot.minute, [])}
              </Text>
            </View>

            <TouchableOpacity
              onPress={() =>
                setDialog({
                  title: 'Eliminar alarma rápida',
                  message: `¿Quitar la alarma de las ${formatTime(firstSlot.hour, firstSlot.minute)}?`,
                  cancelLabel: 'Cancelar',
                  confirmLabel: 'Eliminar',
                  destructive: true,
                  onConfirm: () => {
                    onChangeAlarms(alarms.filter((g) => g.id !== group.id));
                    setDialog(null);
                  },
                })
              }
              style={styles.deleteQuickBtn}
            >
              <Ionicons name="close" size={20} color={THEME.colors.white} />
            </TouchableOpacity>
          </View>
          <View style={styles.badgesRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {group.volume > 0 ? `🔊 ${group.volume}%` : '🔇 Silencio'}
              </Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {group.vibrationEnabled ? '📳 Vibración' : 'Sin vibración'}
              </Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>🗑️ Se borra al sonar</Text>
            </View>
          </View>
        </BubbleCard>
      );
    }

    return (
      <BubbleCard
        key={group.id}
        color={isInactiveSection ? THEME.colors.cardAlt : THEME.colors.card}
        depth={4}
        style={{ marginBottom: 12 }}
        contentStyle={{ padding: 14 }}
      >
        <View style={styles.cardHeader}>
          <TouchableOpacity
            onPress={() => openEditModal(group)}
            activeOpacity={0.75}
            style={{ flex: 1, marginRight: 8 }}
          >
            {isMulti ? (
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                <Text style={[styles.bigTime, isInactiveSection && { color: THEME.colors.inkSoft }]}>
                  {formatTime(firstSlot.hour, firstSlot.minute)}
                </Text>
                <Text style={styles.arrowTime}>→ {formatTime(lastSlot.hour, lastSlot.minute)}</Text>
              </View>
            ) : (
              <Text style={[styles.bigTime, isInactiveSection && { color: THEME.colors.inkSoft }]}>
                {formatTime(group.baseHour, group.baseMinute)}
              </Text>
            )}
            <Text style={styles.alarmLabel} numberOfLines={1}>
              {group.label || (isMulti ? `Grupo de ${group.slots.length} alarmas` : 'Alarma')}
            </Text>
            <Text style={styles.alarmMeta}>
              {formatRepeatDays(group.repeatDays)}
              {isMulti ? ` · cada ${group.intervalMinutes} min (${activeSlotsCount}/${group.slots.length} ON)` : ''}
            </Text>
          </TouchableOpacity>

          {!isMulti ? (
            <BubbleSwitch
              value={!!firstSlot?.enabled}
              onValueChange={(next) => toggleSlot(group.id, firstSlot.id, next)}
              activeColor={THEME.colors.alarms}
            />
          ) : isInactiveSection ? (
            <SquishyButton
              color={THEME.colors.alarms}
              onPress={() => setGroupAll(group.id, true)}
              contentStyle={{ paddingHorizontal: 12, paddingVertical: 8 }}
            >
              <Text style={styles.actionPillText}>Encender</Text>
            </SquishyButton>
          ) : allowMasterOff ? (
            <SquishyButton
              color={THEME.colors.dangerSoft}
              onPress={() => setGroupAll(group.id, false)}
              contentStyle={{ paddingHorizontal: 10, paddingVertical: 7 }}
            >
              <Text style={[styles.actionPillText, { fontSize: 11 }]}>Apagar todo</Text>
            </SquishyButton>
          ) : (
            <View style={styles.lockedBadge}>
              <Text style={styles.lockedBadgeText}>1 a 1 🔒</Text>
            </View>
          )}
        </View>

        <View style={styles.badgesRow}>
          {group.heavySleeper && (
            <View style={[styles.badge, { backgroundColor: THEME.colors.dangerSoft }]}>
              <Text style={styles.badgeText}>🔥 Despertar pesado</Text>
            </View>
          )}
          {group.deleteAfterRing && (
            <View style={[styles.badge, { backgroundColor: THEME.colors.summarySoft }]}>
              <Text style={styles.badgeText}>🗑️ Borrar al sonar</Text>
            </View>
          )}
          {!isMulti && firstSlot?.mathEnabled && (
            <View style={[styles.badge, { backgroundColor: THEME.colors.purpleSoft }]}>
              <Text style={styles.badgeText}>
                🧮 Nv.{firstSlot.mathLevel} ×{firstSlot.mathCount}
              </Text>
            </View>
          )}
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {group.volume > 0 ? `🔊 ${group.volume}%` : '🔇 0%'}
              {group.vibrationEnabled ? ' · 📳' : ''}
            </Text>
          </View>
        </View>

        {isMulti && (
          <View style={styles.slotsContainer}>
            {group.slots.map((slot, idx) => (
              <View key={slot.id} style={styles.slotRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <View
                    style={[
                      styles.slotDot,
                      { backgroundColor: slot.enabled ? THEME.colors.alarms : '#dfd2a9' },
                    ]}
                  >
                    <Text style={styles.slotIndex}>{idx + 1}</Text>
                  </View>
                  <Text
                    style={[
                      styles.slotTime,
                      !slot.enabled && { color: THEME.colors.inkMuted, textDecorationLine: 'line-through' },
                    ]}
                  >
                    {formatTime(slot.hour, slot.minute)}
                  </Text>
                  {slot.mathEnabled && (
                    <View style={styles.slotMathBadge}>
                      <Text style={styles.slotMathText}>
                        🧮 {slot.mathLevel}/{slot.mathCount}
                      </Text>
                    </View>
                  )}
                </View>

                <BubbleSwitch
                  value={slot.enabled}
                  onValueChange={(next) => toggleSlot(group.id, slot.id, next)}
                  activeColor={THEME.colors.alarms}
                  size="sm"
                />
              </View>
            ))}
          </View>
        )}

        <View style={styles.cardFooter}>
          <TouchableOpacity onPress={() => openEditModal(group)} style={styles.footerChip}>
            <Ionicons name="pencil" size={13} color={THEME.colors.ink} />
            <Text style={styles.footerChipText}>Editar</Text>
          </TouchableOpacity>
          <Text style={styles.toneFootText} numberOfLines={1}>
            🎵 {getToneName(group.toneId, customTones, group.toneName)}
          </Text>
        </View>
      </BubbleCard>
    );
  };

  const hasAnyInactive = TIME_WINDOWS.some((w) => inactiveByWindow[w.key].length > 0);
  const currentSlotCfg = slotConfigs[selectedSlotIdx] || {
    mathEnabled: false,
    mathLevel: 3,
    mathCount: 2,
  };
  const currentLevelMeta = MATH_LEVEL_META[Math.max(1, Math.min(6, currentSlotCfg.mathLevel))];
  const quickTargetDate = new Date(Date.now() + quickMinutes * 60000);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 170 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionTitle, { marginBottom: 10 }]}>
          🔔 ACTIVAS ({activeGroups.length})
        </Text>

        {activeGroups.length === 0 ? (
          <BubbleCard color={THEME.colors.card} contentStyle={{ alignItems: 'center', paddingVertical: 26 }} style={{ marginBottom: 16 }}>
            <Text style={styles.emptyTitle}>Sin alarmas activas</Text>
            <Text style={styles.emptySub}>No hay ninguna alarma activada.</Text>
          </BubbleCard>
        ) : (
          activeGroups.map((g) => renderAlarmCard(g, false))
        )}

        {hasAnyInactive && (
          <View style={{ marginTop: 10 }}>
            <Text style={[styles.sectionTitle, { marginBottom: 8 }]}>
              💤 INACTIVAS POR FRANJA
            </Text>
            {TIME_WINDOWS.map((win) => {
              const items = inactiveByWindow[win.key];
              if (items.length === 0) return null;
              const isCollapsed = collapsedWindows[win.key];
              return (
                <View key={win.key} style={{ marginBottom: 10 }}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() =>
                      setCollapsedWindows((prev) => ({ ...prev, [win.key]: !prev[win.key] }))
                    }
                    style={styles.windowHeader}
                  >
                    <Text style={{ fontSize: 18 }}>{win.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.windowTitle}>{win.label}</Text>
                      <Text style={styles.windowRange}>{win.range}</Text>
                    </View>
                    <View style={styles.windowCountPill}>
                      <Text style={styles.windowCountText}>{items.length}</Text>
                    </View>
                    <Ionicons
                      name={isCollapsed ? 'chevron-down' : 'chevron-up'}
                      size={20}
                      color={THEME.colors.ink}
                    />
                  </TouchableOpacity>
                  {!isCollapsed && (
                    <View style={{ marginTop: 8 }}>
                      {items.map((g) => renderAlarmCard(g, true))}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* DOS BOTONES FLOTANTES: Izquierda = Alarma rápida | Derecha = Nueva alarma */}
      <View style={styles.fabRow}>
        <SquishyButton
          color={THEME.colors.yellowBright}
          radius={999}
          depth={4}
          onPress={() => {
            setQuickMinutes(0);
            setQuickVolume(0);
            setQuickVibration(true);
            setQuickVisible(true);
          }}
          contentStyle={styles.fabBtn}
        >
          <Ionicons name="flash" size={18} color={THEME.colors.ink} />
          <Text style={styles.fabText}>Rápida</Text>
        </SquishyButton>

        <SquishyButton
          color={THEME.colors.alarms}
          radius={999}
          depth={4}
          onPress={openCreateModal}
          contentStyle={styles.fabBtn}
        >
          <Ionicons name="add" size={20} color={THEME.colors.ink} />
          <Text style={styles.fabText}>Nueva</Text>
        </SquishyButton>
      </View>

      {/* MODAL ALARMA RÁPIDA (estilo referencia en estética chicle) */}
      <Modal
        visible={quickVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setQuickVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.quickSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Alarma rápida</Text>
              <TouchableOpacity onPress={() => setQuickVisible(false)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color={THEME.colors.ink} />
              </TouchableOpacity>
            </View>

            <View style={styles.quickReadoutBox}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={styles.quickDeltaText}>{formatQuickDelta(quickMinutes)}</Text>
                <TouchableOpacity
                  onPress={() => setQuickMinutes(0)}
                  style={styles.resetBtn}
                  hitSlop={8}
                >
                  <Ionicons name="refresh" size={20} color={THEME.colors.ink} />
                </TouchableOpacity>
              </View>
              <Text style={styles.quickTargetText}>
                Sonar a las {formatTime(quickTargetDate.getHours(), quickTargetDate.getMinutes())}
              </Text>
            </View>

            {/* Rejilla 2x3 */}
            <View style={styles.quickGrid}>
              {QUICK_PRESETS.map((p) => (
                <SquishyButton
                  key={p.minutes}
                  color={THEME.colors.card}
                  depth={3}
                  onPress={() => setQuickMinutes((prev) => prev + p.minutes)}
                  style={{ width: '31.5%' }}
                  contentStyle={{ paddingVertical: 14, alignItems: 'center' }}
                >
                  <Text style={styles.quickPresetText}>{p.label}</Text>
                </SquishyButton>
              ))}
            </View>

            {/* Barra de volumen (predeterminado 0) + vibración (predeterminado ON) */}
            <View style={styles.quickAudioRow}>
              <Ionicons
                name={quickVolume > 0 ? 'volume-high' : 'volume-mute'}
                size={22}
                color={THEME.colors.ink}
              />
              <View style={{ flex: 1 }}>
                <BubbleSlider
                  min={0}
                  max={100}
                  step={5}
                  value={quickVolume}
                  onChange={setQuickVolume}
                  fillColor={THEME.colors.alarms}
                />
              </View>
              <Text style={styles.volPct}>{quickVolume}%</Text>
              <View style={styles.vertDivider} />
              <Ionicons
                name="phone-portrait-outline"
                size={20}
                color={THEME.colors.ink}
              />
              <BubbleSwitch
                value={quickVibration}
                onValueChange={setQuickVibration}
                activeColor={THEME.colors.calendar}
                size="sm"
              />
            </View>

            <SquishyButton
              color={THEME.colors.alarms}
              disabled={quickMinutes <= 0}
              onPress={handleSaveQuickAlarm}
              contentStyle={{ paddingVertical: 15, alignItems: 'center' }}
            >
              <Text style={styles.saveText}>Guardar</Text>
            </SquishyButton>
          </View>
        </View>
      </Modal>

      {/* MODAL CREAR / EDITAR ALARMA */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          stopTonePreview();
          setModalVisible(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingId ? 'Editar alarma' : 'Nueva alarma'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  stopTonePreview();
                  setModalVisible(false);
                }}
                style={styles.modalClose}
              >
                <Ionicons name="close" size={22} color={THEME.colors.ink} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
              {/* RUEDA DE HORA + CUENTA ATRÁS */}
              <BubbleCard color={THEME.colors.alarmsSoft} depth={4} contentStyle={{ padding: 14, alignItems: 'center' }} style={{ marginBottom: 12 }}>
                <TimeWheelPicker
                  hour={baseHour}
                  minute={baseMinute}
                  onChangeHour={setBaseHour}
                  onChangeMinute={setBaseMinute}
                  syncKey={wheelSyncKey}
                />
                <View style={styles.countdownBanner}>
                  <Text style={styles.countdownBannerText}>
                    ⏳ {formatCountdownToSlot(baseHour, baseMinute, repeatDays)}
                  </Text>
                </View>
              </BubbleCard>

              {/* GRUPO DE ALARMAS */}
              <BubbleCard color={THEME.colors.card} depth={4} contentStyle={{ padding: 14 }} style={{ marginBottom: 12 }}>
                <Text style={styles.formLabel}>Cantidad de alarmas</Text>
                <View style={styles.chipsRow}>
                  {[1, 2, 3, 4, 5, 6, 8].map((n) => (
                    <TouchableOpacity
                      key={n}
                      onPress={() => {
                        setCount(n);
                        ensureSlotConfigsLength(n);
                      }}
                      style={[
                        styles.pillBtn,
                        count === n && { backgroundColor: THEME.colors.alarms },
                      ]}
                    >
                      <Text style={styles.pillBtnText}>{n}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {count > 1 && (
                  <>
                    <Text style={[styles.formLabel, { marginTop: 12 }]}>Espaciado</Text>
                    <View style={styles.chipsRow}>
                      {INTERVAL_OPTIONS.map((mins) => (
                        <TouchableOpacity
                          key={mins}
                          onPress={() => setIntervalMinutes(mins)}
                          style={[
                            styles.pillBtn,
                            intervalMinutes === mins && { backgroundColor: THEME.colors.yellowBright },
                          ]}
                        >
                          <Text style={styles.pillBtnText}>{mins}m</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}
              </BubbleCard>

              {/* RETO MATEMÁTICO POR CADA ALARMA (CON BARRAS) */}
              <BubbleCard color={THEME.colors.purpleSoft} depth={4} contentStyle={{ padding: 14 }} style={{ marginBottom: 12 }}>
                <Text style={styles.formLabel}>
                  🧮 Reto matemático {count > 1 ? '(por alarma)' : ''}
                </Text>

                {count > 1 && (
                  <View style={[styles.chipsRow, { marginTop: 8, marginBottom: 10 }]}>
                    {previewSlots.map((s, idx) => {
                      const active = selectedSlotIdx === idx;
                      return (
                        <TouchableOpacity
                          key={idx}
                          onPress={() => setSelectedSlotIdx(idx)}
                          style={[
                            styles.slotSelectPill,
                            active && { backgroundColor: THEME.colors.purple },
                          ]}
                        >
                          <Text style={styles.pillBtnText}>
                            {formatTime(s.hour, s.minute)}
                            {s.mathEnabled ? ' 🧮' : ''}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                <View style={styles.switchRow}>
                  <Text style={styles.formLabelSmall}>
                    {count > 1
                      ? `Activar en ${formatTime(previewSlots[selectedSlotIdx]?.hour || 0, previewSlots[selectedSlotIdx]?.minute || 0)}`
                      : 'Activar reto matemático'}
                  </Text>
                  <BubbleSwitch
                    value={currentSlotCfg.mathEnabled}
                    onValueChange={(v) => updateSelectedSlotMath({ mathEnabled: v })}
                    activeColor={THEME.colors.purple}
                    size="sm"
                  />
                </View>

                {currentSlotCfg.mathEnabled && (
                  <View style={{ marginTop: 10 }}>
                    <View style={styles.sliderLabelRow}>
                      <Text style={styles.formLabelSmall}>Dificultad</Text>
                      <View style={[styles.levelPill, { backgroundColor: currentLevelMeta.color }]}>
                        <Text style={styles.levelPillText}>
                          {currentSlotCfg.mathLevel}/6 · {currentLevelMeta.label} ({currentLevelMeta.example})
                        </Text>
                      </View>
                    </View>
                    <BubbleSlider
                      min={1}
                      max={6}
                      step={1}
                      value={currentSlotCfg.mathLevel}
                      onChange={(val) => updateSelectedSlotMath({ mathLevel: val })}
                      fillColor={currentLevelMeta.color}
                      showTicks
                    />

                    <View style={[styles.sliderLabelRow, { marginTop: 8 }]}>
                      <Text style={styles.formLabelSmall}>Cantidad de operaciones</Text>
                      <Text style={styles.sliderValueText}>{currentSlotCfg.mathCount}</Text>
                    </View>
                    <BubbleSlider
                      min={1}
                      max={10}
                      step={1}
                      value={currentSlotCfg.mathCount}
                      onChange={(val) => updateSelectedSlotMath({ mathCount: val })}
                      fillColor={THEME.colors.purple}
                      showTicks
                    />

                    {count > 1 && (
                      <TouchableOpacity onPress={copySelectedMathToAll} style={styles.copyAllBtn}>
                        <Text style={styles.copyAllText}>Copiar esta config a todas las alarmas</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </BubbleCard>

              {/* SONIDO, VOLUMEN Y VIBRACIÓN */}
              <BubbleCard color={THEME.colors.calendarSoft} depth={4} contentStyle={{ padding: 14 }} style={{ marginBottom: 12 }}>
                <TouchableOpacity
                  onPress={() => setToneModalVisible(true)}
                  style={styles.toneSelectorRow}
                >
                  <Text style={styles.formLabel}>🎵 Tono</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={styles.toneSelectedText} numberOfLines={1}>
                      {toneName}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={THEME.colors.ink} />
                  </View>
                </TouchableOpacity>

                <View style={styles.divider} />

                <View style={styles.sliderLabelRow}>
                  <Text style={styles.formLabelSmall}>
                    {volume > 0 ? '🔊 Volumen' : '🔇 Volumen (silencio)'}
                  </Text>
                  <Text style={styles.sliderValueText}>{volume}%</Text>
                </View>
                <BubbleSlider
                  min={0}
                  max={100}
                  step={5}
                  value={volume}
                  onChange={setVolume}
                  fillColor={THEME.colors.calendar}
                />

                <View style={styles.divider} />

                <View style={styles.switchRow}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.formLabelSmall}>📳 Vibración</Text>
                    <Text style={styles.helperText}>Vibración fuerte al sonar la alarma.</Text>
                  </View>
                  <BubbleSwitch
                    value={vibrationEnabled}
                    onValueChange={setVibrationEnabled}
                    activeColor={THEME.colors.calendar}
                    size="sm"
                  />
                </View>
              </BubbleCard>

              {/* ETIQUETA */}
              <Text style={styles.formLabelOutside}>Etiqueta (opcional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Etiqueta de la alarma..."
                placeholderTextColor={THEME.colors.inkMuted}
                value={label}
                onChangeText={setLabel}
              />

              {/* REPETICIÓN */}
              <Text style={styles.formLabelOutside}>Repetir</Text>
              <View style={styles.chipsRow}>
                {DAY_LETTER_MONDAY.map(({ day, label: dLabel }) => {
                  const active = repeatDays.includes(day);
                  return (
                    <TouchableOpacity
                      key={day}
                      onPress={() =>
                        setRepeatDays((prev) =>
                          prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                        )
                      }
                      style={[
                        styles.dayChip,
                        active && { backgroundColor: THEME.colors.yellowBright },
                      ]}
                    >
                      <Text style={styles.pillBtnText}>{dLabel}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={[styles.chipsRow, { marginTop: 6, marginBottom: 12 }]}>
                <TouchableOpacity onPress={() => setRepeatDays([1, 2, 3, 4, 5])} style={styles.quickDayBtn}>
                  <Text style={styles.quickDayText}>L–V</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setRepeatDays([0, 1, 2, 3, 4, 5, 6])} style={styles.quickDayBtn}>
                  <Text style={styles.quickDayText}>Todos</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setRepeatDays([])} style={styles.quickDayBtn}>
                  <Text style={styles.quickDayText}>Una vez</Text>
                </TouchableOpacity>
              </View>

              {/* OPCIONES AVANZADAS */}
              <BubbleCard color={THEME.colors.card} depth={4} contentStyle={{ padding: 14 }} style={{ marginBottom: 12 }}>
                <View style={styles.switchRow}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.formLabelSmall}>🔥 Modo despertar pesado</Text>
                    <Text style={styles.helperText}>
                      Desactiva el botón de apagar el grupo entero y quita el botón posponer.
                    </Text>
                  </View>
                  <BubbleSwitch
                    value={heavySleeper}
                    onValueChange={setHeavySleeper}
                    activeColor={THEME.colors.danger}
                    size="sm"
                  />
                </View>

                <View style={styles.divider} />

                <View style={styles.switchRow}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.formLabelSmall}>🗑️ Borrar al sonar</Text>
                    <Text style={styles.helperText}>
                      Se elimina automáticamente al apagarla en vez de quedar inactiva.
                    </Text>
                  </View>
                  <BubbleSwitch
                    value={deleteAfterRing}
                    onValueChange={setDeleteAfterRing}
                    activeColor={THEME.colors.summary}
                    size="sm"
                  />
                </View>
              </BubbleCard>

              {/* PROBAR ALARMA DENTRO DE CREACIÓN / EDICIÓN */}
              <SquishyButton
                color={THEME.colors.yellowBright}
                onPress={() => {
                  stopTonePreview();
                  const draft = buildCurrentDraftGroup();
                  const targetSlot = draft.slots[selectedSlotIdx] || draft.slots[0];
                  if (targetSlot) onTestAlarm(draft, targetSlot.id);
                }}
                style={{ marginBottom: 12 }}
                contentStyle={{ paddingVertical: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <Ionicons name="play-circle-outline" size={20} color={THEME.colors.ink} />
                <Text style={styles.actionPillText}>Probar esta alarma</Text>
              </SquishyButton>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                {editingId && (
                  <SquishyButton
                    color={THEME.colors.danger}
                    onPress={() =>
                      setDialog({
                        title: 'Eliminar alarma',
                        message: '¿Seguro que quieres eliminar esta alarma?',
                        cancelLabel: 'Cancelar',
                        confirmLabel: 'Eliminar',
                        destructive: true,
                        onConfirm: () => {
                          onChangeAlarms(alarms.filter((g) => g.id !== editingId));
                          setDialog(null);
                          setModalVisible(false);
                        },
                      })
                    }
                    style={{ width: 56 }}
                    contentStyle={{ paddingVertical: 14, alignItems: 'center' }}
                  >
                    <Ionicons name="trash-outline" size={20} color={THEME.colors.white} />
                  </SquishyButton>
                )}
                <SquishyButton
                  color={THEME.colors.alarms}
                  onPress={handleSaveAlarm}
                  style={{ flex: 1 }}
                  contentStyle={{ paddingVertical: 14, alignItems: 'center' }}
                >
                  <Text style={styles.saveText}>
                    {editingId ? 'GUARDAR CAMBIOS' : count > 1 ? `CREAR GRUPO (${count})` : 'CREAR ALARMA'}
                  </Text>
                </SquishyButton>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL SELECTOR DE TONOS */}
      <Modal
        visible={toneModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          stopTonePreview();
          setToneModalVisible(false);
        }}
      >
        <View style={styles.centerOverlay}>
          <View style={styles.toneSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🎵 Elegir tono</Text>
              <TouchableOpacity
                onPress={() => {
                  stopTonePreview();
                  setToneModalVisible(false);
                }}
                style={styles.modalClose}
              >
                <Ionicons name="close" size={22} color={THEME.colors.ink} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 8 }}>
              {BUILT_IN_TONES.map((t) => {
                const selected = toneId === t.id && !toneUri;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => {
                      setToneId(t.id);
                      setToneName(t.name);
                      setToneUri(null);
                      playTonePreview(t.id, null, Math.max(volume, 40));
                    }}
                    style={[
                      styles.toneRow,
                      selected && { backgroundColor: THEME.colors.yellowBright },
                    ]}
                  >
                    <Text style={{ fontSize: 18 }}>{t.emoji}</Text>
                    <Text style={styles.toneRowText}>{t.name}</Text>
                    {selected && <Ionicons name="checkmark-circle" size={20} color={THEME.colors.ink} />}
                  </TouchableOpacity>
                );
              })}

              {customTones.length > 0 && (
                <Text style={[styles.formLabelOutside, { marginTop: 8, marginBottom: 2 }]}>
                  Mis tonos MP3
                </Text>
              )}
              {customTones.map((ct) => {
                const selected = toneId === ct.id;
                return (
                  <TouchableOpacity
                    key={ct.id}
                    onPress={() => {
                      setToneId(ct.id);
                      setToneName(ct.name);
                      setToneUri(ct.uri);
                      playTonePreview(ct.id, ct.uri, Math.max(volume, 40));
                    }}
                    style={[
                      styles.toneRow,
                      selected && { backgroundColor: THEME.colors.calendarSoft },
                    ]}
                  >
                    <Text style={{ fontSize: 18 }}>🎧</Text>
                    <Text style={[styles.toneRowText, { flex: 1 }]} numberOfLines={1}>
                      {ct.name}
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        setDialog({
                          title: 'Eliminar tono',
                          message: `¿Quitar "${ct.name}" de tu lista?`,
                          cancelLabel: 'Cancelar',
                          confirmLabel: 'Eliminar',
                          destructive: true,
                          onConfirm: () => {
                            onDeleteCustomTone(ct.id);
                            if (toneId === ct.id) {
                              setToneId('clasico');
                              setToneName('Clásico');
                              setToneUri(null);
                            }
                            setDialog(null);
                          },
                        })
                      }
                      style={{ padding: 4 }}
                    >
                      <Ionicons name="trash-outline" size={16} color={THEME.colors.danger} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <SquishyButton
              color={THEME.colors.calendar}
              onPress={handlePickMp3Tone}
              style={{ marginTop: 12 }}
              contentStyle={{ paddingVertical: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            >
              <Ionicons name="folder-open-outline" size={18} color={THEME.colors.ink} />
              <Text style={styles.actionPillText}>Añadir MP3 del móvil</Text>
            </SquishyButton>

            <SquishyButton
              color={THEME.colors.alarms}
              onPress={() => {
                stopTonePreview();
                setToneModalVisible(false);
              }}
              style={{ marginTop: 8 }}
              contentStyle={{ paddingVertical: 11, alignItems: 'center' }}
            >
              <Text style={styles.saveText}>Listo</Text>
            </SquishyButton>
          </View>
        </View>
      </Modal>

      <BubbleDialog
        visible={!!dialog}
        title={dialog?.title || ''}
        message={dialog?.message || ''}
        confirmLabel={dialog?.confirmLabel}
        cancelLabel={dialog?.cancelLabel}
        destructive={dialog?.destructive}
        onConfirm={() => dialog?.onConfirm()}
        onCancel={dialog?.cancelLabel ? () => setDialog(null) : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontFamily: THEME.fonts.display, fontSize: 16, color: THEME.colors.card },
  emptyTitle: { fontFamily: THEME.fonts.display, fontSize: 18, color: THEME.colors.ink },
  emptySub: { fontFamily: THEME.fonts.body, fontSize: 13.5, color: THEME.colors.inkSoft, textAlign: 'center', marginTop: 4 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bigTime: { fontFamily: THEME.fonts.display, fontSize: 32, color: THEME.colors.ink, lineHeight: 36 },
  arrowTime: { fontFamily: THEME.fonts.heading, fontSize: 16, color: THEME.colors.inkSoft },
  alarmLabel: { fontFamily: THEME.fonts.heading, fontSize: 15, color: THEME.colors.ink, marginTop: 2 },
  alarmMeta: { fontFamily: THEME.fonts.body, fontSize: 12, color: THEME.colors.inkSoft, marginTop: 1 },
  actionPillText: { fontFamily: THEME.fonts.heading, fontSize: 13, color: THEME.colors.ink },
  lockedBadge: {
    backgroundColor: THEME.colors.yellowSoft,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  lockedBadgeText: { fontFamily: THEME.fonts.bodyBold, fontSize: 11, color: THEME.colors.ink },
  deleteQuickBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.colors.danger,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  badge: {
    backgroundColor: THEME.colors.cardAlt,
    borderRadius: 999,
    borderWidth: 1.8,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  badgeText: { fontFamily: THEME.fonts.bodyBold, fontSize: 11, color: THEME.colors.ink },
  slotsContainer: {
    marginTop: 10,
    backgroundColor: THEME.colors.cardAlt,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  slotRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 3 },
  slotDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotIndex: { fontFamily: THEME.fonts.bodyBold, fontSize: 11, color: THEME.colors.ink },
  slotTime: { fontFamily: THEME.fonts.display, fontSize: 19, color: THEME.colors.ink },
  slotMathBadge: {
    backgroundColor: THEME.colors.purpleSoft,
    borderWidth: 1.5,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  slotMathText: { fontFamily: THEME.fonts.bodyBold, fontSize: 10, color: THEME.colors.ink },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 2,
    borderTopColor: 'rgba(43,30,0,0.1)',
    gap: 8,
  },
  footerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.colors.white,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  footerChipText: { fontFamily: THEME.fonts.bodyBold, fontSize: 11.5, color: THEME.colors.ink },
  toneFootText: { fontFamily: THEME.fonts.bodyBold, fontSize: 11.5, color: THEME.colors.inkSoft, flex: 1, textAlign: 'right' },
  windowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.colors.cardAlt,
    borderRadius: 20,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  windowTitle: { fontFamily: THEME.fonts.heading, fontSize: 15, color: THEME.colors.ink },
  windowRange: { fontFamily: THEME.fonts.body, fontSize: 11.5, color: THEME.colors.inkSoft },
  windowCountPill: {
    backgroundColor: THEME.colors.yellowBright,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  windowCountText: { fontFamily: THEME.fonts.bodyBold, fontSize: 12, color: THEME.colors.ink },
  fabRow: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 94,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  fabText: { fontFamily: THEME.fonts.display, fontSize: 15, color: THEME.colors.ink },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(43,30,0,0.72)', justifyContent: 'flex-end' },
  centerOverlay: { flex: 1, backgroundColor: 'rgba(43,30,0,0.72)', justifyContent: 'center', alignItems: 'center', padding: 18 },
  quickSheet: {
    backgroundColor: THEME.colors.modal,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 3,
    borderColor: THEME.colors.ink,
    padding: 20,
  },
  quickReadoutBox: { alignItems: 'center', marginVertical: 10 },
  quickDeltaText: { fontFamily: THEME.fonts.display, fontSize: 42, color: THEME.colors.ink },
  resetBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.colors.cardAlt,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTargetText: { fontFamily: THEME.fonts.bodyBold, fontSize: 14, color: THEME.colors.inkSoft, marginTop: 2 },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginVertical: 14,
  },
  quickPresetText: { fontFamily: THEME.fonts.heading, fontSize: 14, color: THEME.colors.ink },
  quickAudioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.card,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16,
  },
  volPct: { fontFamily: THEME.fonts.bodyBold, fontSize: 12, color: THEME.colors.ink, width: 34, textAlign: 'right' },
  vertDivider: { width: 2, height: 22, backgroundColor: 'rgba(43,30,0,0.18)' },
  modalSheet: {
    backgroundColor: THEME.colors.modal,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 3,
    borderColor: THEME.colors.ink,
    padding: 18,
    maxHeight: '92%',
  },
  toneSheet: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: THEME.colors.modal,
    borderRadius: 28,
    borderWidth: 3,
    borderBottomWidth: 7,
    borderColor: THEME.colors.ink,
    padding: 18,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  modalTitle: { fontFamily: THEME.fonts.display, fontSize: 20, color: THEME.colors.ink },
  modalClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.colors.cardAlt,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownBanner: {
    marginTop: 10,
    backgroundColor: THEME.colors.yellowBright,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  countdownBannerText: { fontFamily: THEME.fonts.heading, fontSize: 13, color: THEME.colors.ink },
  formLabel: { fontFamily: THEME.fonts.heading, fontSize: 14, color: THEME.colors.ink },
  formLabelSmall: { fontFamily: THEME.fonts.heading, fontSize: 13, color: THEME.colors.ink },
  formLabelOutside: { fontFamily: THEME.fonts.heading, fontSize: 13, color: THEME.colors.ink, marginBottom: 6, marginLeft: 4 },
  helperText: { fontFamily: THEME.fonts.body, fontSize: 11.5, color: THEME.colors.inkSoft, marginTop: 1 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 6 },
  pillBtn: {
    minWidth: 38,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.white,
    alignItems: 'center',
  },
  slotSelectPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.white,
  },
  dayChip: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillBtnText: { fontFamily: THEME.fonts.bodyBold, fontSize: 12, color: THEME.colors.ink },
  quickDayBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1.8,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.cardAlt,
  },
  quickDayText: { fontFamily: THEME.fonts.bodyBold, fontSize: 11, color: THEME.colors.ink },
  sliderLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  sliderValueText: { fontFamily: THEME.fonts.display, fontSize: 15, color: THEME.colors.ink },
  levelPill: {
    borderRadius: 999,
    borderWidth: 1.8,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  levelPillText: { fontFamily: THEME.fonts.bodyBold, fontSize: 11, color: THEME.colors.ink },
  copyAllBtn: {
    marginTop: 8,
    alignSelf: 'center',
    backgroundColor: THEME.colors.white,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  copyAllText: { fontFamily: THEME.fonts.bodyBold, fontSize: 11.5, color: THEME.colors.ink },
  toneSelectorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toneSelectedText: { fontFamily: THEME.fonts.bodyBold, fontSize: 13.5, color: THEME.colors.inkSoft, maxWidth: 170 },
  toneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.colors.white,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  toneRowText: { fontFamily: THEME.fonts.heading, fontSize: 14, color: THEME.colors.ink, flex: 1 },
  input: {
    backgroundColor: THEME.colors.white,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: THEME.fonts.bodyBold,
    fontSize: 15,
    color: THEME.colors.ink,
    marginBottom: 12,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  divider: { height: 2, backgroundColor: 'rgba(43,30,0,0.12)', marginVertical: 10 },
  saveText: { fontFamily: THEME.fonts.display, fontSize: 16, color: THEME.colors.ink },
});
