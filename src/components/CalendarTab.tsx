import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  EVENT_COLORS,
  EVENT_EMOJIS,
  REMINDER_OFFSET_KEYS,
  REMINDER_OFFSET_META,
  THEME,
} from '../theme';
import {
  CalendarEvent,
  CustomTone,
  EventStylePreset,
  ReminderOffset,
  TaskItem,
} from '../types';
import {
  eventOccursOnDate,
  formatDayHeader,
  formatShortDate,
  formatTime,
  getMonthGrid,
  makeId,
  MONTH_NAMES_ES,
  MONTH_SHORT_ES,
  parseISODate,
  toISODate,
} from '../utils/dateUtils';
import { BubbleCard } from './BubbleCard';
import { BubbleDialog } from './BubbleDialog';
import { BubbleSlider } from './BubbleSlider';
import { BubbleSwitch } from './BubbleSwitch';
import { DateWheelModal } from './DateWheelModal';
import { SquishyButton } from './SquishyButton';
import { TimeWheelPicker } from './TimeWheelPicker';

interface CalendarTabProps {
  events: CalendarEvent[];
  tasks: TaskItem[];
  eventPresets: EventStylePreset[];
  customTones: CustomTone[];
  initialDate?: string | null;
  onChangeEvents: (next: CalendarEvent[]) => void;
  onSaveEventPreset: (preset: EventStylePreset) => void;
  onDeleteEventPreset: (presetId: string) => void;
  onCompleteTask: (taskId: string) => void;
}

const WEEKDAYS_HEADER = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const YEAR_ITEM_H = 42;

function extractLastGrapheme(raw: string): string {
  const cleaned = raw.replace(/\s+/g, '');
  if (!cleaned) return '';
  try {
    const Seg = (Intl as any)?.Segmenter;
    if (Seg) {
      const segs = Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(cleaned)) as { segment: string }[];
      if (segs.length > 0) return segs[segs.length - 1].segment;
    }
  } catch {
    // Fallback below
  }
  const chars = Array.from(cleaned);
  return chars[chars.length - 1] || '';
}

export function CalendarTab({
  events,
  tasks,
  eventPresets,
  customTones,
  initialDate,
  onChangeEvents,
  onSaveEventPreset,
  onDeleteEventPreset,
  onCompleteTask,
}: CalendarTabProps) {
  const todayIso = toISODate(new Date());
  const initD = initialDate ? parseISODate(initialDate) : new Date();

  const [viewYear, setViewYear] = useState(initD.getFullYear());
  const [viewMonth, setViewMonth] = useState(initD.getMonth());
  const [selectedDate, setSelectedDate] = useState(initialDate || todayIso);

  useEffect(() => {
    if (!initialDate) return;
    const d = parseISODate(initialDate);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setSelectedDate(initialDate);
  }, [initialDate]);

  // Navegador rápido de mes y año (rueda de años)
  const [jumpModalVisible, setJumpModalVisible] = useState(false);
  const [jumpYear, setJumpYear] = useState(initD.getFullYear());
  const jumpYearRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const yearsList = useMemo(() => {
    const curr = new Date().getFullYear();
    return Array.from({ length: 36 }, (_, i) => curr - 10 + i);
  }, []);

  useEffect(() => {
    if (!jumpModalVisible) return;
    const t = setTimeout(() => {
      const idx = Math.max(0, yearsList.indexOf(jumpYear));
      jumpYearRef.current?.scrollTo({ y: idx * YEAR_ITEM_H, animated: false });
    }, 80);
    return () => clearTimeout(t);
  }, [jumpModalVisible, yearsList]);

  // Modal crear / editar evento
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [dateInput, setDateInput] = useState(todayIso);
  const [timeInput, setTimeInput] = useState('00:00');
  const [emoji, setEmoji] = useState('📅');
  const [color, setColor] = useState(EVENT_COLORS[8]);
  const [styleName, setStyleName] = useState('');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [showStylePicker, setShowStylePicker] = useState(false);
  const [showCustomEmojiInput, setShowCustomEmojiInput] = useState(false);
  const [customEmojiValue, setCustomEmojiValue] = useState('');
  const customEmojiRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [repeatYearly, setRepeatYearly] = useState(false);
  const [reminders, setReminders] = useState<ReminderOffset[]>([]);
  const [note, setNote] = useState('');

  // Alarma opcional del evento
  const [alarmEnabled, setAlarmEnabled] = useState(false);
  const [alarmHour, setAlarmHour] = useState(9);
  const [alarmMinute, setAlarmMinute] = useState(0);
  const [alarmVolume, setAlarmVolume] = useState(80);
  const [alarmVibration, setAlarmVibration] = useState(true);
  const [alarmToneId, setAlarmToneId] = useState('clasico');
  const [alarmToneName, setAlarmToneName] = useState('Clásico');
  const [alarmToneUri, setAlarmToneUri] = useState<string | null>(null);
  const [alarmTimeModalVisible, setAlarmTimeModalVisible] = useState(false);
  const [alarmTimeSyncKey, setAlarmTimeSyncKey] = useState(0);
  const [alarmToneModalVisible, setAlarmToneModalVisible] = useState(false);

  const [dateWheelVisible, setDateWheelVisible] = useState(false);
  const [remindersModalVisible, setRemindersModalVisible] = useState(false);

  const [dialog, setDialog] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const monthCells = useMemo(() => getMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const selectedDayEvents = useMemo(
    () => events.filter((ev) => eventOccursOnDate(ev, selectedDate)),
    [events, selectedDate]
  );

  const selectedDayTasks = useMemo(
    () => tasks.filter((t) => !t.pinned && t.dueDate === selectedDate),
    [tasks, selectedDate]
  );

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const openJumpModal = () => {
    setJumpYear(viewYear);
    setJumpModalVisible(true);
  };

  const openCreateModal = (dateOverride?: string) => {
    setEditingId(null);
    setTitle('');
    setDateInput(dateOverride || selectedDate);
    setTimeInput('00:00');
    setEmoji('📅');
    setColor(EVENT_COLORS[8]);
    setStyleName('');
    setActivePresetId(null);
    setShowStylePicker(false);
    setShowCustomEmojiInput(false);
    setCustomEmojiValue('');
    setRepeatYearly(false);
    setReminders([]);
    setNote('');
    setAlarmEnabled(false);
    setAlarmHour(9);
    setAlarmMinute(0);
    setAlarmVolume(80);
    setAlarmVibration(true);
    setAlarmToneId('clasico');
    setAlarmToneName('Clásico');
    setAlarmToneUri(null);
    setModalVisible(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    setEditingId(ev.id);
    setTitle(ev.title);
    setDateInput(ev.date);
    setTimeInput(ev.time || '00:00');
    setEmoji(ev.emoji || '📅');
    setColor(ev.color || EVENT_COLORS[8]);
    setStyleName(ev.styleName || '');
    const matched = eventPresets.find((p) => p.emoji === (ev.emoji || '📅') && p.color === (ev.color || EVENT_COLORS[8]));
    setActivePresetId(matched ? matched.id : null);
    setShowStylePicker(false);
    setShowCustomEmojiInput(false);
    setCustomEmojiValue('');
    setRepeatYearly(ev.repeatYearly);
    setReminders(Array.isArray(ev.reminders) ? [...ev.reminders] : []);
    setNote(ev.note || '');
    const [ah, am] = (ev.alarmTime || '09:00').split(':').map((v) => parseInt(v, 10));
    setAlarmEnabled(!!ev.alarmEnabled);
    setAlarmHour(isNaN(ah) ? 9 : ah);
    setAlarmMinute(isNaN(am) ? 0 : am);
    setAlarmVolume(typeof ev.alarmVolume === 'number' ? ev.alarmVolume : 80);
    setAlarmVibration(typeof ev.alarmVibration === 'boolean' ? ev.alarmVibration : true);
    setAlarmToneId(ev.alarmToneId || 'clasico');
    setAlarmToneName(getToneName(ev.alarmToneId, customTones, ev.alarmToneName));
    setAlarmToneUri(ev.alarmToneUri || null);
    setModalVisible(true);
  };

  const toggleReminder = (key: ReminderOffset) => {
    setReminders((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSavePreset = () => {
    const cleanName = styleName.trim() || emoji;
    const preset: EventStylePreset = {
      id: makeId('preset'),
      name: cleanName,
      emoji: emoji.trim() || '📅',
      color,
    };
    onSaveEventPreset(preset);
    setDialog({
      title: 'Estilo guardado',
      message: `Se ha guardado "${preset.emoji} ${preset.name}" para reutilizarlo fácilmente.`,
      confirmLabel: 'OK',
      onConfirm: () => setDialog(null),
    });
  };

  const handleSave = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setDialog({
        title: 'Falta el título',
        message: 'Escribe un nombre para el evento.',
        confirmLabel: 'Aceptar',
        onConfirm: () => setDialog(null),
      });
      return;
    }

    const cleanTime = timeInput.trim() || '00:00';
    const payload: CalendarEvent = {
      id: editingId || makeId('event'),
      title: cleanTitle,
      date: dateInput,
      time: cleanTime,
      emoji: emoji.trim() || '📅',
      color,
      styleName: styleName.trim() || undefined,
      repeatYearly,
      reminders,
      note: note.trim() || undefined,
      alarmEnabled,
      alarmTime: formatTime(alarmHour, alarmMinute),
      alarmVolume,
      alarmVibration,
      alarmToneId,
      alarmToneName,
      alarmToneUri,
      createdAt: editingId
        ? events.find((e) => e.id === editingId)?.createdAt || new Date().toISOString()
        : new Date().toISOString(),
    };

    if (editingId) {
      onChangeEvents(events.map((ev) => (ev.id === editingId ? payload : ev)));
    } else {
      onChangeEvents([...events, payload]);
    }
    setModalVisible(false);
  };

  const getColorsForDate = (iso: string): string[] => {
    const colors: string[] = [];
    events.forEach((ev) => {
      if (eventOccursOnDate(ev, iso)) {
        const c = ev.color || THEME.colors.calendar;
        if (!colors.includes(c)) colors.push(c);
      }
    });
    if (tasks.some((t) => !t.pinned && t.dueDate === iso)) {
      if (!colors.includes(THEME.colors.tasks)) colors.push(THEME.colors.tasks);
    }
    return colors.slice(0, 4);
  };

  const remindersSummary = useMemo(() => {
    if (reminders.length === 0) return 'Sin avisos';
    const ordered = REMINDER_OFFSET_KEYS.filter((k) => reminders.includes(k));
    const labels = ordered.map((k) => REMINDER_OFFSET_META[k].short);
    return labels.length <= 4 ? labels.join(', ') : `${labels.slice(0, 3).join(', ')} +${labels.length - 3}`;
  }, [reminders]);

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 120 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Tarjeta de calendario mensual */}
      <BubbleCard color={THEME.colors.card} style={{ marginBottom: 14 }} contentStyle={{ padding: 14 }}>
        <View style={styles.monthHeader}>
          <SquishyButton
            color={THEME.colors.calendarSoft}
            depth={3}
            onPress={() => shiftMonth(-1)}
            contentStyle={styles.monthNavBtn}
          >
            <Ionicons name="chevron-back" size={18} color={THEME.colors.ink} />
          </SquishyButton>

          <TouchableOpacity onPress={openJumpModal} activeOpacity={0.75} style={styles.monthJumpBtn}>
            <Text style={styles.monthTitle}>
              {MONTH_NAMES_ES[viewMonth]} {viewYear}
            </Text>
            <Ionicons name="chevron-down" size={18} color={THEME.colors.ink} />
          </TouchableOpacity>

          <SquishyButton
            color={THEME.colors.calendarSoft}
            depth={3}
            onPress={() => shiftMonth(1)}
            contentStyle={styles.monthNavBtn}
          >
            <Ionicons name="chevron-forward" size={18} color={THEME.colors.ink} />
          </SquishyButton>
        </View>

        <View style={styles.weekdaysRow}>
          {WEEKDAYS_HEADER.map((d) => (
            <Text key={d} style={styles.weekdayLabel}>
              {d}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {monthCells.map((iso, idx) => {
            if (!iso) return <View key={`empty-${idx}`} style={styles.dayCell} />;
            const dayNum = parseInt(iso.split('-')[2], 10);
            const isSelected = iso === selectedDate;
            const isToday = iso === todayIso;
            const colors = getColorsForDate(iso);
            const hasEvents = colors.length > 0;

            return (
              <TouchableOpacity
                key={iso}
                onPress={() => setSelectedDate(iso)}
                activeOpacity={0.7}
                style={styles.dayCell}
              >
                <View
                  style={[
                    styles.daySquare,
                    isToday && !hasEvents && !isSelected && styles.daySquareToday,
                    isSelected && !hasEvents && styles.daySquareSelectedEmpty,
                    hasEvents && styles.daySquareHasEvents,
                    isSelected && hasEvents && styles.daySquareSelectedFilled,
                  ]}
                >
                  {/* Relleno de color completo (1, 2, 3 o 4 cuadrantes) */}
                  {colors.length === 1 && (
                    <View
                      pointerEvents="none"
                      style={[StyleSheet.absoluteFill, { backgroundColor: colors[0] }]}
                    />
                  )}
                  {(colors.length === 2 || colors.length === 3) && (
                    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
                      {colors.map((c, i) => (
                        <View key={i} style={{ flex: 1, backgroundColor: c }} />
                      ))}
                    </View>
                  )}
                  {colors.length >= 4 && (
                    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                      <View style={{ flex: 1, flexDirection: 'row' }}>
                        <View style={{ flex: 1, backgroundColor: colors[0] }} />
                        <View style={{ flex: 1, backgroundColor: colors[1] }} />
                      </View>
                      <View style={{ flex: 1, flexDirection: 'row' }}>
                        <View style={{ flex: 1, backgroundColor: colors[2] }} />
                        <View style={{ flex: 1, backgroundColor: colors[3] }} />
                      </View>
                    </View>
                  )}

                  {/* Número del día (HOY destacado en alto contraste) */}
                  <View style={isToday ? styles.dayNumBadgeToday : hasEvents ? styles.dayNumBadge : undefined}>
                    <Text style={[styles.dayNum, isToday && styles.dayNumToday]}>{dayNum}</Text>
                  </View>

                  {/* Etiqueta HOY bien visible incluso cuando la casilla tiene color de evento */}
                  {isToday && (
                    <View style={styles.todayTag} pointerEvents="none">
                      <Text style={styles.todayTagText}>HOY</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </BubbleCard>

      {/* Panel del día seleccionado (sin sección de próximas fechas) */}
      <BubbleCard color={THEME.colors.calendarSoft} style={{ marginBottom: 14 }} contentStyle={{ padding: 14 }}>
        <View style={styles.selectedHeader}>
          <Text style={styles.selectedTitle} numberOfLines={1}>
            {formatDayHeader(selectedDate, todayIso)}
          </Text>
          <SquishyButton
            color={THEME.colors.calendar}
            depth={3}
            onPress={() => openCreateModal(selectedDate)}
            contentStyle={{ paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 4 }}
          >
            <Ionicons name="add" size={16} color={THEME.colors.ink} />
            <Text style={styles.addBtnText}>Añadir</Text>
          </SquishyButton>
        </View>

        {selectedDayEvents.length === 0 && selectedDayTasks.length === 0 ? (
          <Text style={styles.emptyDayText}>Sin eventos en esta fecha.</Text>
        ) : (
          <View style={{ gap: 8, marginTop: 8 }}>
            {selectedDayEvents.map((ev) => (
              <TouchableOpacity
                key={ev.id}
                onPress={() => openEditModal(ev)}
                activeOpacity={0.75}
                style={styles.eventItem}
              >
                <View style={[styles.evIcon, { backgroundColor: ev.color || THEME.colors.calendar }]}>
                  <Text style={{ fontSize: 18 }}>{ev.emoji || '📅'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.evTitle}>{ev.title}</Text>
                  <Text style={styles.evSub}>
                    {ev.time || '00:00'}
                    {ev.repeatYearly ? ' · Anual' : ''}
                    {ev.reminders?.length ? ` · ${ev.reminders.length} aviso${ev.reminders.length > 1 ? 's' : ''}` : ''}
                    {ev.alarmEnabled ? ` · ⏰ ${ev.alarmTime || '09:00'}` : ''}
                  </Text>
                </View>
                <Ionicons name="pencil" size={15} color={THEME.colors.inkSoft} />
              </TouchableOpacity>
            ))}

            {selectedDayTasks.map((t) => (
              <View key={t.id} style={styles.eventItem}>
                <TouchableOpacity
                  onPress={() => onCompleteTask(t.id)}
                  style={styles.taskCheckMini}
                  hitSlop={6}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.evTitle}>{t.text}</Text>
                  <Text style={styles.evSub}>Tarea (se fija este día)</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </BubbleCard>

      {/* Modal salto rápido de mes y año */}
      <Modal
        visible={jumpModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setJumpModalVisible(false)}
      >
        <View style={styles.centerOverlay}>
          <View style={styles.jumpCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Ir a fecha</Text>
              <TouchableOpacity onPress={() => setJumpModalVisible(false)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color={THEME.colors.ink} />
              </TouchableOpacity>
            </View>

            {/* Rueda de año */}
            <View style={{ alignItems: 'center', marginBottom: 14 }}>
              <Text style={styles.yearWheelLabel}>AÑO</Text>
              <View style={styles.yearWheelBox}>
                <View pointerEvents="none" style={styles.yearWheelBand} />
                <ScrollView
                  ref={jumpYearRef}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                  snapToInterval={YEAR_ITEM_H}
                  decelerationRate="fast"
                  contentContainerStyle={{ paddingVertical: YEAR_ITEM_H }}
                  onMomentumScrollEnd={(e) => {
                    const idx = Math.max(0, Math.min(yearsList.length - 1, Math.round(e.nativeEvent.contentOffset.y / YEAR_ITEM_H)));
                    setJumpYear(yearsList[idx]);
                  }}
                  onScrollEndDrag={(e) => {
                    const idx = Math.max(0, Math.min(yearsList.length - 1, Math.round(e.nativeEvent.contentOffset.y / YEAR_ITEM_H)));
                    setJumpYear(yearsList[idx]);
                  }}
                >
                  {yearsList.map((y) => (
                    <View key={y} style={styles.yearWheelItem}>
                      <Text style={[styles.yearWheelText, jumpYear === y && styles.yearWheelTextActive]}>
                        {y}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            </View>

            {/* Cuadrícula 3x4 de meses */}
            <View style={styles.monthsGrid}>
              {MONTH_SHORT_ES.map((mName, mIdx) => {
                const active = jumpYear === viewYear && mIdx === viewMonth;
                return (
                  <TouchableOpacity
                    key={mName}
                    onPress={() => {
                      setViewYear(jumpYear);
                      setViewMonth(mIdx);
                      setJumpModalVisible(false);
                    }}
                    style={[
                      styles.monthCell,
                      active && { backgroundColor: THEME.colors.calendar },
                    ]}
                  >
                    <Text style={styles.monthCellText}>{mName}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <SquishyButton
              color={THEME.colors.yellowBright}
              onPress={() => {
                const now = new Date();
                setViewYear(now.getFullYear());
                setViewMonth(now.getMonth());
                setSelectedDate(toISODate(now));
                setJumpModalVisible(false);
              }}
              style={{ marginTop: 12 }}
              contentStyle={{ paddingVertical: 10, alignItems: 'center' }}
            >
              <Text style={styles.addBtnText}>Ir a hoy</Text>
            </SquishyButton>
          </View>
        </View>
      </Modal>

      {/* Modal Crear / Editar Evento */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingId ? 'Editar fecha' : 'Nueva fecha'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color={THEME.colors.ink} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 14 }}>
              {/* Estilos guardados reutilizables */}
              {eventPresets.length > 0 && (
                <View style={{ marginBottom: 10 }}>
                  <Text style={styles.formLabel}>Estilos guardados (pulsación larga para borrar)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
                    {eventPresets.map((p) => {
                      const isActive = activePresetId === p.id;
                      return (
                        <TouchableOpacity
                          key={p.id}
                          onPress={() => {
                            setEmoji(p.emoji);
                            setColor(p.color);
                            setStyleName(p.name);
                            setActivePresetId(p.id);
                          }}
                          onLongPress={() =>
                            setDialog({
                              title: 'Eliminar estilo',
                              message: `¿Borrar "${p.emoji} ${p.name}" de tus estilos guardados?`,
                              cancelLabel: 'Cancelar',
                              confirmLabel: 'Eliminar',
                              destructive: true,
                              onConfirm: () => {
                                onDeleteEventPreset(p.id);
                                if (activePresetId === p.id) setActivePresetId(null);
                                setDialog(null);
                              },
                            })
                          }
                          style={[
                            styles.presetChip,
                            { backgroundColor: p.color },
                            isActive && styles.presetChipActive,
                          ]}
                        >
                          <Text style={styles.pillChipText}>
                            {isActive ? '✓ ' : ''}{p.emoji} {p.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Selector compacto de Emoji + Color */}
              <TouchableOpacity
                onPress={() => setShowStylePicker((v) => !v)}
                style={styles.styleSummaryRow}
              >
                <View style={[styles.evIcon, { backgroundColor: color }]}>
                  <Text style={{ fontSize: 18 }}>{emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.formLabelInline}>Emoji y color</Text>
                  <Text style={styles.helperText}>
                    {styleName ? styleName : 'Toca para personalizar o guardar combinación'}
                  </Text>
                </View>
                <Ionicons
                  name={showStylePicker ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={THEME.colors.ink}
                />
              </TouchableOpacity>

              {showStylePicker && (
                <BubbleCard color={THEME.colors.card} depth={3} contentStyle={{ padding: 12 }} style={{ marginBottom: 12 }}>
                  <View style={styles.emojiGrid}>
                    {EVENT_EMOJIS.map((em) => (
                      <TouchableOpacity
                        key={em}
                        onPress={() => {
                          setEmoji(em);
                          setActivePresetId(null);
                          setShowCustomEmojiInput(false);
                        }}
                        style={[
                          styles.emojiCell,
                          emoji === em && { backgroundColor: THEME.colors.yellowBright },
                        ]}
                      >
                        <Text style={{ fontSize: 19 }}>{em}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <TouchableOpacity
                      onPress={() => {
                        setShowCustomEmojiInput(true);
                        setCustomEmojiValue('');
                        setTimeout(() => customEmojiRef.current?.focus(), 80);
                      }}
                      style={styles.customEmojiBtn}
                    >
                      <Text style={styles.pillChipText}>✏️ Elegir otro emoji</Text>
                    </TouchableOpacity>
                    {showCustomEmojiInput && (
                      <TextInput
                        ref={customEmojiRef}
                        style={styles.customEmojiInput}
                        value={customEmojiValue}
                        placeholder=""
                        onChangeText={(txt) => {
                          const picked = extractLastGrapheme(txt);
                          setCustomEmojiValue(picked);
                          if (picked) {
                            setEmoji(picked);
                            setActivePresetId(null);
                          }
                        }}
                      />
                    )}
                  </View>

                  <View style={[styles.colorRow, { marginTop: 10 }]}>
                    {EVENT_COLORS.map((c) => (
                      <TouchableOpacity
                        key={c}
                        onPress={() => {
                          setColor(c);
                          setActivePresetId(null);
                        }}
                        style={[
                          styles.colorSwatch,
                          { backgroundColor: c },
                          color === c && styles.colorSwatchActive,
                        ]}
                      />
                    ))}
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 0, paddingVertical: 8 }]}
                      placeholder="Nombre (ej: Cumple, Médico)"
                      placeholderTextColor={THEME.colors.inkMuted}
                      value={styleName}
                      onChangeText={setStyleName}
                    />
                    <SquishyButton
                      color={THEME.colors.yellowBright}
                      depth={3}
                      onPress={handleSavePreset}
                      contentStyle={{ paddingHorizontal: 12, paddingVertical: 9 }}
                    >
                      <Text style={styles.addBtnText}>Guardar</Text>
                    </SquishyButton>
                  </View>
                </BubbleCard>
              )}

              <Text style={styles.formLabel}>Nombre</Text>
              <TextInput
                style={styles.input}
                placeholder="Título del evento..."
                placeholderTextColor={THEME.colors.inkMuted}
                value={title}
                onChangeText={setTitle}
              />

              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
                <View style={{ flex: 1.3 }}>
                  <Text style={styles.formLabel}>Fecha</Text>
                  <TouchableOpacity
                    onPress={() => setDateWheelVisible(true)}
                    style={styles.dateButton}
                  >
                    <Ionicons name="calendar-outline" size={16} color={THEME.colors.ink} />
                    <Text style={styles.dateButtonText}>{formatShortDate(dateInput)} {dateInput.split('-')[0]}</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ flex: 0.9 }}>
                  <Text style={styles.formLabel}>Hora aviso</Text>
                  <TextInput
                    style={[styles.input, { marginBottom: 0, textAlign: 'center' }]}
                    placeholder="00:00"
                    placeholderTextColor={THEME.colors.inkMuted}
                    value={timeInput}
                    onChangeText={setTimeInput}
                  />
                </View>
              </View>

              <BubbleCard color={THEME.colors.card} depth={3} contentStyle={{ padding: 12 }} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.formLabelInline}>Repetir cada año</Text>
                  </View>
                  <BubbleSwitch
                    value={repeatYearly}
                    onValueChange={setRepeatYearly}
                    activeColor={THEME.colors.calendar}
                    size="sm"
                  />
                </View>
              </BubbleCard>

              {/* Selector compacto de avisos múltiples */}
              <TouchableOpacity
                onPress={() => setRemindersModalVisible(true)}
                style={styles.reminderRow}
              >
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.formLabelInline}>🔔 Avisos</Text>
                  <Text style={styles.helperText} numberOfLines={1}>
                    {remindersSummary}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={THEME.colors.ink} />
              </TouchableOpacity>

              {/* Alarma opcional del evento */}
              <BubbleCard color={THEME.colors.alarmsSoft} depth={3} contentStyle={{ padding: 12 }} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.formLabelInline}>⏰ Alarma del evento</Text>
                    <Text style={styles.helperText}>
                      {alarmEnabled
                        ? `Sonará a las ${formatTime(alarmHour, alarmMinute)}`
                        : 'Desactivada'}
                    </Text>
                  </View>
                  <BubbleSwitch
                    value={alarmEnabled}
                    onValueChange={setAlarmEnabled}
                    activeColor={THEME.colors.alarms}
                    size="sm"
                  />
                </View>

                {alarmEnabled && (
                  <View style={{ marginTop: 10, gap: 10 }}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => {
                          setAlarmTimeSyncKey((k) => k + 1);
                          setAlarmTimeModalVisible(true);
                        }}
                        style={[styles.dateButton, { flex: 1, paddingVertical: 9 }]}
                      >
                        <Ionicons name="time-outline" size={16} color={THEME.colors.ink} />
                        <Text style={styles.dateButtonText}>
                          {formatTime(alarmHour, alarmMinute)}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => setAlarmToneModalVisible(true)}
                        style={[styles.dateButton, { flex: 1.4, paddingVertical: 9 }]}
                      >
                        <Ionicons name="musical-notes-outline" size={16} color={THEME.colors.ink} />
                        <Text style={[styles.dateButtonText, { fontSize: 13 }]} numberOfLines={1}>
                          {alarmToneName}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Ionicons
                        name={alarmVolume > 0 ? 'volume-high' : 'volume-mute'}
                        size={19}
                        color={THEME.colors.ink}
                      />
                      <View style={{ flex: 1 }}>
                        <BubbleSlider
                          min={0}
                          max={100}
                          step={5}
                          value={alarmVolume}
                          onChange={setAlarmVolume}
                          fillColor={THEME.colors.alarms}
                        />
                      </View>
                      <Text style={styles.volPct}>{alarmVolume}%</Text>
                      <BubbleSwitch
                        value={alarmVibration}
                        onValueChange={setAlarmVibration}
                        activeColor={THEME.colors.calendar}
                        size="sm"
                      />
                    </View>
                  </View>
                )}
              </BubbleCard>

              <Text style={styles.formLabel}>Nota (opcional)</Text>
              <TextInput
                style={[styles.input, { minHeight: 62, textAlignVertical: 'top' }]}
                placeholder="Detalles..."
                placeholderTextColor={THEME.colors.inkMuted}
                value={note}
                onChangeText={setNote}
                multiline
              />

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                {editingId && (
                  <SquishyButton
                    color={THEME.colors.danger}
                    onPress={() =>
                      setDialog({
                        title: 'Eliminar fecha',
                        message: '¿Seguro que quieres borrar este evento del calendario?',
                        cancelLabel: 'Cancelar',
                        confirmLabel: 'Eliminar',
                        destructive: true,
                        onConfirm: () => {
                          onChangeEvents(events.filter((ev) => ev.id !== editingId));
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
                  color={THEME.colors.calendar}
                  onPress={handleSave}
                  style={{ flex: 1 }}
                  contentStyle={{ paddingVertical: 14, alignItems: 'center' }}
                >
                  <Text style={styles.saveText}>
                    {editingId ? 'GUARDAR CAMBIOS' : 'AÑADIR FECHA'}
                  </Text>
                </SquishyButton>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal compacto de avisos múltiples */}
      <Modal
        visible={remindersModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRemindersModalVisible(false)}
      >
        <View style={styles.centerOverlay}>
          <View style={styles.jumpCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🔔 Días de aviso</Text>
              <TouchableOpacity onPress={() => setRemindersModalVisible(false)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color={THEME.colors.ink} />
              </TouchableOpacity>
            </View>

            <View style={styles.remindersGrid}>
              {REMINDER_OFFSET_KEYS.map((off) => {
                const active = reminders.includes(off);
                return (
                  <TouchableOpacity
                    key={off}
                    onPress={() => toggleReminder(off)}
                    style={[
                      styles.reminderOption,
                      active && { backgroundColor: THEME.colors.yellowBright },
                    ]}
                  >
                    <Ionicons
                      name={active ? 'checkbox' : 'square-outline'}
                      size={18}
                      color={THEME.colors.ink}
                    />
                    <Text style={styles.pillChipText}>{REMINDER_OFFSET_META[off].label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <SquishyButton
              color={THEME.colors.calendar}
              onPress={() => setRemindersModalVisible(false)}
              style={{ marginTop: 14 }}
              contentStyle={{ paddingVertical: 11, alignItems: 'center' }}
            >
              <Text style={styles.saveText}>Listo</Text>
            </SquishyButton>
          </View>
        </View>
      </Modal>

      <DateWheelModal
        visible={dateWheelVisible}
        title="📅 Fecha del evento"
        value={dateInput}
        onConfirm={(iso) => setDateInput(iso)}
        onClose={() => setDateWheelVisible(false)}
      />

      {/* Modal hora de alarma del evento */}
      <Modal
        visible={alarmTimeModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAlarmTimeModalVisible(false)}
      >
        <View style={styles.centerOverlay}>
          <View style={styles.jumpCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>⏰ Hora de la alarma</Text>
              <TouchableOpacity onPress={() => setAlarmTimeModalVisible(false)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color={THEME.colors.ink} />
              </TouchableOpacity>
            </View>
            <TimeWheelPicker
              hour={alarmHour}
              minute={alarmMinute}
              onChangeHour={setAlarmHour}
              onChangeMinute={setAlarmMinute}
              syncKey={alarmTimeSyncKey}
            />
            <SquishyButton
              color={THEME.colors.alarms}
              onPress={() => setAlarmTimeModalVisible(false)}
              style={{ marginTop: 14 }}
              contentStyle={{ paddingVertical: 11, alignItems: 'center' }}
            >
              <Text style={styles.saveText}>Listo</Text>
            </SquishyButton>
          </View>
        </View>
      </Modal>

      {/* Modal tono de alarma del evento */}
      <Modal
        visible={alarmToneModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          stopTonePreview();
          setAlarmToneModalVisible(false);
        }}
      >
        <View style={styles.centerOverlay}>
          <View style={styles.jumpCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🎵 Tono</Text>
              <TouchableOpacity
                onPress={() => {
                  stopTonePreview();
                  setAlarmToneModalVisible(false);
                }}
                style={styles.modalClose}
              >
                <Ionicons name="close" size={22} color={THEME.colors.ink} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ gap: 8 }}>
              {BUILT_IN_TONES.map((t) => {
                const selected = alarmToneId === t.id && !alarmToneUri;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => {
                      setAlarmToneId(t.id);
                      setAlarmToneName(t.name);
                      setAlarmToneUri(null);
                      playTonePreview(t.id, null, Math.max(alarmVolume, 40));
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
              {customTones.map((ct) => {
                const selected = alarmToneId === ct.id;
                return (
                  <TouchableOpacity
                    key={ct.id}
                    onPress={() => {
                      setAlarmToneId(ct.id);
                      setAlarmToneName(ct.name);
                      setAlarmToneUri(ct.uri);
                      playTonePreview(ct.id, ct.uri, Math.max(alarmVolume, 40));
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
                    {selected && <Ionicons name="checkmark-circle" size={20} color={THEME.colors.ink} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <SquishyButton
              color={THEME.colors.alarms}
              onPress={() => {
                stopTonePreview();
                setAlarmToneModalVisible(false);
              }}
              style={{ marginTop: 12 }}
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  monthNavBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  monthJumpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.colors.yellowSoft,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  monthTitle: { fontFamily: THEME.fonts.display, fontSize: 17, color: THEME.colors.ink },
  weekdaysRow: { flexDirection: 'row', marginBottom: 6 },
  weekdayLabel: { flex: 1, textAlign: 'center', fontFamily: THEME.fonts.heading, fontSize: 12, color: THEME.colors.inkSoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.285%',
    aspectRatio: 1,
    padding: 2,
  },
  daySquare: {
    flex: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  daySquareToday: {
    borderWidth: 2,
    borderColor: THEME.colors.calendarDark,
    backgroundColor: THEME.colors.calendarSoft,
  },
  daySquareSelectedEmpty: {
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.yellowBright,
  },
  daySquareHasEvents: {
    borderWidth: 1.8,
    borderColor: THEME.colors.ink,
  },
  daySquareSelectedFilled: {
    borderWidth: 3,
    borderColor: THEME.colors.ink,
  },
  dayNumBadge: {
    minWidth: 22,
    height: 20,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 247, 219, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  dayNumBadgeToday: {
    minWidth: 22,
    height: 20,
    borderRadius: 999,
    backgroundColor: THEME.colors.ink,
    borderWidth: 1.5,
    borderColor: THEME.colors.yellowBright,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  dayNumToday: {
    color: THEME.colors.yellowBright,
  },
  todayTag: {
    position: 'absolute',
    bottom: 2,
    backgroundColor: THEME.colors.ink,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  todayTagText: {
    fontFamily: THEME.fonts.display,
    fontSize: 7.5,
    color: THEME.colors.yellowBright,
    lineHeight: 9,
  },
  dayNum: { fontFamily: THEME.fonts.heading, fontSize: 13, color: THEME.colors.ink },
  selectedHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  selectedTitle: { fontFamily: THEME.fonts.display, fontSize: 16, color: THEME.colors.ink, flex: 1 },
  addBtnText: { fontFamily: THEME.fonts.heading, fontSize: 12.5, color: THEME.colors.ink },
  emptyDayText: { fontFamily: THEME.fonts.body, fontSize: 13.5, color: THEME.colors.inkSoft, marginTop: 10, textAlign: 'center' },
  eventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.colors.white,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    padding: 10,
  },
  evIcon: {
    width: 38,
    height: 38,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  evTitle: { fontFamily: THEME.fonts.heading, fontSize: 14.5, color: THEME.colors.ink },
  evSub: { fontFamily: THEME.fonts.body, fontSize: 12, color: THEME.colors.inkSoft },
  taskCheckMini: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2.2,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.tasksSoft,
  },
  centerOverlay: { flex: 1, backgroundColor: 'rgba(43,30,0,0.72)', justifyContent: 'center', alignItems: 'center', padding: 18 },
  jumpCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: THEME.colors.modal,
    borderRadius: 28,
    borderWidth: 3,
    borderBottomWidth: 7,
    borderColor: THEME.colors.ink,
    padding: 18,
  },
  yearWheelLabel: { fontFamily: THEME.fonts.heading, fontSize: 11, color: THEME.colors.inkSoft, marginBottom: 4 },
  yearWheelBox: {
    width: 130,
    height: YEAR_ITEM_H * 3,
    backgroundColor: THEME.colors.white,
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    overflow: 'hidden',
  },
  yearWheelBand: {
    position: 'absolute',
    top: YEAR_ITEM_H,
    left: 6,
    right: 6,
    height: YEAR_ITEM_H,
    borderRadius: 12,
    backgroundColor: THEME.colors.yellowSoft,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
  },
  yearWheelItem: { height: YEAR_ITEM_H, alignItems: 'center', justifyContent: 'center' },
  yearWheelText: { fontFamily: THEME.fonts.heading, fontSize: 18, color: THEME.colors.inkMuted },
  yearWheelTextActive: { fontFamily: THEME.fonts.display, fontSize: 23, color: THEME.colors.ink },
  monthsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  monthCell: {
    width: '31%',
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.white,
    alignItems: 'center',
  },
  monthCellText: { fontFamily: THEME.fonts.heading, fontSize: 13.5, color: THEME.colors.ink },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(43,30,0,0.72)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: THEME.colors.modal,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 3,
    borderColor: THEME.colors.ink,
    padding: 18,
    maxHeight: '90%',
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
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
  presetChip: {
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  presetChipActive: {
    borderWidth: 3,
    borderBottomWidth: 5,
  },
  styleSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.colors.white,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    borderRadius: 18,
    padding: 10,
    marginBottom: 12,
  },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, justifyContent: 'space-between' },
  emojiCell: {
    width: '15.2%',
    height: 40,
    borderRadius: 12,
    borderWidth: 1.8,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customEmojiBtn: {
    backgroundColor: THEME.colors.yellowSoft,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  customEmojiInput: {
    minWidth: 58,
    height: 44,
    backgroundColor: THEME.colors.white,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    borderRadius: 12,
    textAlign: 'center',
    textAlignVertical: 'center',
    paddingVertical: 0,
    paddingHorizontal: 6,
    fontSize: 22,
    lineHeight: 28,
    includeFontPadding: false,
    color: THEME.colors.ink,
  },
  volPct: { fontFamily: THEME.fonts.bodyBold, fontSize: 12, color: THEME.colors.ink, width: 34, textAlign: 'right' },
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
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
  },
  colorSwatchActive: {
    borderWidth: 3.5,
    transform: [{ scale: 1.15 }],
  },
  formLabel: { fontFamily: THEME.fonts.heading, fontSize: 13, color: THEME.colors.ink, marginBottom: 6, marginLeft: 4 },
  formLabelInline: { fontFamily: THEME.fonts.heading, fontSize: 13.5, color: THEME.colors.ink },
  helperText: { fontFamily: THEME.fonts.body, fontSize: 11.5, color: THEME.colors.inkSoft },
  input: {
    backgroundColor: THEME.colors.white,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: THEME.fonts.bodyBold,
    fontSize: 14.5,
    color: THEME.colors.ink,
    marginBottom: 12,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.colors.white,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  dateButtonText: { fontFamily: THEME.fonts.heading, fontSize: 14, color: THEME.colors.ink },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.white,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
  },
  remindersGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  reminderOption: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.colors.white,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  pillChipText: { fontFamily: THEME.fonts.bodyBold, fontSize: 12, color: THEME.colors.ink },
  saveText: { fontFamily: THEME.fonts.display, fontSize: 16, color: THEME.colors.ink },
});
