import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlarmsTab } from '../../src/components/AlarmsTab';
import { CalendarTab } from '../../src/components/CalendarTab';
import { RingingAlarmModal } from '../../src/components/RingingAlarmModal';
import { SettingsModal } from '../../src/components/SettingsModal';
import { SummaryTab } from '../../src/components/SummaryTab';
import { TasksTab } from '../../src/components/TasksTab';
import { requestNotificationPermissions, syncAllNotifications } from '../../src/notifications';
import {
  loadAllData,
  saveAlarms,
  saveCustomTones,
  saveEventPresets,
  saveEvents,
  saveSettings,
  saveTasks,
} from '../../src/storage';
import { TAB_COLORS, THEME } from '../../src/theme';
import {
  AlarmGroup,
  AppSettings,
  CalendarEvent,
  CustomTone,
  DEFAULT_SETTINGS,
  EventStylePreset,
  RingingAlarmContext,
  TabKey,
  TaskItem,
} from '../../src/types';
import { eventOccursOnDate, formatTime, makeId, pad2, toISODate } from '../../src/utils/dateUtils';

const appIconImg = require('../../assets/images/lifetracker_icon.jpg');

const TAB_ITEMS: { key: TabKey; icon: keyof typeof Ionicons.glyphMap; activeIcon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'summary', icon: 'sunny-outline', activeIcon: 'sunny' },
  { key: 'alarms', icon: 'alarm-outline', activeIcon: 'alarm' },
  { key: 'tasks', icon: 'checkbox-outline', activeIcon: 'checkbox' },
  { key: 'calendar', icon: 'calendar-outline', activeIcon: 'calendar' },
];

export default function LifeTrackerApp() {
  const [loaded, setLoaded] = useState(false);
  const [currentTab, setCurrentTab] = useState<TabKey>('summary');
  const [calendarJumpDate, setCalendarJumpDate] = useState<string | null>(null);

  const [alarms, setAlarms] = useState<AlarmGroup[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [customTones, setCustomTones] = useState<CustomTone[]>([]);
  const [eventPresets, setEventPresets] = useState<EventStylePreset[]>([]);

  const [settingsVisible, setSettingsVisible] = useState(false);
  const [ringing, setRinging] = useState<RingingAlarmContext | null>(null);

  const [undoTask, setUndoTask] = useState<{ task: TaskItem; index: number } | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lastTriggeredRef = useRef<string>('');
  const lastDayRef = useRef<string>(toISODate(new Date()));
  const alarmsRef = useRef<AlarmGroup[]>(alarms);
  alarmsRef.current = alarms;
  const eventsRef = useRef<CalendarEvent[]>(events);
  eventsRef.current = events;

  // Carga inicial + auto-fijado de tareas vencidas
  useEffect(() => {
    let alive = true;
    loadAllData().then((data) => {
      if (!alive) return;
      const todayIso = toISODate(new Date());
      lastDayRef.current = todayIso;
      const promotedTasks = data.tasks.map((t) =>
        !t.pinned && t.dueDate && t.dueDate <= todayIso
          ? { ...t, pinned: true, dueDate: null }
          : t
      );
      setAlarms(data.alarms);
      setTasks(promotedTasks);
      setEvents(data.events);
      setSettings(data.settings);
      setCustomTones(data.customTones);
      setEventPresets(data.eventPresets);
      setLoaded(true);
      requestNotificationPermissions().catch(() => {});
    });
    return () => {
      alive = false;
    };
  }, []);

  // Persistencia + sincronización de notificaciones
  useEffect(() => {
    if (!loaded) return;
    saveAlarms(alarms);
    syncAllNotifications(alarms, tasks, events, settings);
  }, [alarms, loaded]);

  useEffect(() => {
    if (!loaded) return;
    saveTasks(tasks);
    syncAllNotifications(alarms, tasks, events, settings);
  }, [tasks, loaded]);

  useEffect(() => {
    if (!loaded) return;
    saveEvents(events);
    syncAllNotifications(alarms, tasks, events, settings);
  }, [events, loaded]);

  useEffect(() => {
    if (!loaded) return;
    saveSettings(settings);
    syncAllNotifications(alarms, tasks, events, settings);
  }, [settings, loaded]);

  useEffect(() => {
    if (!loaded) return;
    saveCustomTones(customTones);
  }, [customTones, loaded]);

  useEffect(() => {
    if (!loaded) return;
    saveEventPresets(eventPresets);
  }, [eventPresets, loaded]);

  // Vigilante cada 1s: alarmas + cambio de día para auto-fijado de tareas
  useEffect(() => {
    if (!loaded) return;
    const interval = setInterval(() => {
      const now = new Date();
      const todayIso = toISODate(now);

      if (todayIso !== lastDayRef.current) {
        lastDayRef.current = todayIso;
        setTasks((prev) =>
          prev.some((t) => !t.pinned && t.dueDate && t.dueDate <= todayIso)
            ? prev.map((t) =>
                !t.pinned && t.dueDate && t.dueDate <= todayIso
                  ? { ...t, pinned: true, dueDate: null }
                  : t
              )
            : prev
        );
      }

      if (ringing) return;
      const hh = now.getHours();
      const mm = now.getMinutes();
      const dow = now.getDay();
      const stamp = `${todayIso} ${pad2(hh)}:${pad2(mm)}`;

      for (const group of alarmsRef.current) {
        const runsToday = group.repeatDays.length === 0 || group.repeatDays.includes(dow);
        if (!runsToday) continue;

        for (let idx = 0; idx < group.slots.length; idx++) {
          const slot = group.slots[idx];
          if (!slot.enabled) continue;
          if (slot.hour !== hh || slot.minute !== mm) continue;

          const key = `${group.id}:${slot.id}:${stamp}`;
          if (lastTriggeredRef.current === key) continue;
          lastTriggeredRef.current = key;

          const nextSlot = group.slots[idx + 1];
          setRinging({
            groupId: group.id,
            slotId: slot.id,
            hour: slot.hour,
            minute: slot.minute,
            label: group.label || (group.isQuick ? 'Alarma rápida' : 'Alarma'),
            isTest: false,
            isQuick: !!group.isQuick,
            deleteAfterRing: !!group.deleteAfterRing || !!group.isQuick,
            slotIndex: idx,
            totalSlots: group.slots.length,
            nextSlotTime: nextSlot && nextSlot.enabled ? formatTime(nextSlot.hour, nextSlot.minute) : undefined,
            heavySleeper: group.heavySleeper,
            mathEnabled: !!slot.mathEnabled,
            mathLevel: slot.mathLevel || 3,
            mathCount: slot.mathCount || 2,
            volume: group.volume,
            vibrationEnabled: group.vibrationEnabled,
            toneId: group.toneId,
            toneUri: group.toneUri,
          });
          return;
        }
      }

      // Alarmas de eventos del calendario
      for (const ev of eventsRef.current) {
        if (!ev.alarmEnabled || !eventOccursOnDate(ev, todayIso)) continue;
        const [eh, em] = (ev.alarmTime || '09:00').split(':').map((v) => parseInt(v, 10));
        if (isNaN(eh) || isNaN(em)) continue;
        if (eh !== hh || em !== mm) continue;

        const key = `ev:${ev.id}:${stamp}`;
        if (lastTriggeredRef.current === key) continue;
        lastTriggeredRef.current = key;

        setRinging({
          groupId: `ev-${ev.id}`,
          slotId: ev.id,
          hour: eh,
          minute: em,
          label: `${ev.emoji || '📅'} ${ev.title}`,
          isTest: false,
          isQuick: false,
          deleteAfterRing: false,
          slotIndex: 0,
          totalSlots: 1,
          heavySleeper: false,
          mathEnabled: false,
          mathLevel: 1,
          mathCount: 1,
          volume: ev.alarmVolume ?? 80,
          vibrationEnabled: ev.alarmVibration ?? true,
          toneId: ev.alarmToneId || 'clasico',
          toneUri: ev.alarmToneUri || null,
        });
        return;
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [loaded, ringing]);

  // Botón atrás en Android
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (settingsVisible) {
        setSettingsVisible(false);
        return true;
      }
      if (currentTab !== 'summary') {
        setCurrentTab('summary');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [settingsVisible, currentTab]);

  const handleNavigateTab = useCallback((tab: TabKey, extra?: { date?: string }) => {
    if (extra?.date) setCalendarJumpDate(extra.date);
    setCurrentTab(tab);
  }, []);

  const handleTestAlarm = useCallback((group: AlarmGroup, slotId: string) => {
    const idx = Math.max(0, group.slots.findIndex((s) => s.id === slotId));
    const slot = group.slots[idx] || group.slots[0];
    const nextSlot = group.slots[idx + 1];
    setRinging({
      groupId: group.id,
      slotId: slot.id,
      hour: slot.hour,
      minute: slot.minute,
      label: group.label || 'Alarma de prueba',
      isTest: true,
      isQuick: false,
      deleteAfterRing: false,
      slotIndex: idx,
      totalSlots: group.slots.length,
      nextSlotTime: nextSlot ? formatTime(nextSlot.hour, nextSlot.minute) : undefined,
      heavySleeper: group.heavySleeper,
      mathEnabled: !!slot.mathEnabled,
      mathLevel: slot.mathLevel || 3,
      mathCount: slot.mathCount || 2,
      volume: group.volume,
      vibrationEnabled: group.vibrationEnabled,
      toneId: group.toneId,
      toneUri: group.toneUri,
    });
  }, []);

  const handleDismissAlarm = useCallback((ctx: RingingAlarmContext) => {
    setRinging(null);
    if (ctx.isTest || ctx.groupId.startsWith('ev-')) return;

    setAlarms((prev) => {
      const next: AlarmGroup[] = [];
      for (const g of prev) {
        if (g.id !== ctx.groupId) {
          next.push(g);
          continue;
        }
        if (ctx.deleteAfterRing || ctx.isQuick) {
          const remaining = g.slots.filter((s) => s.id !== ctx.slotId);
          if (remaining.length > 0) {
            next.push({ ...g, slots: remaining, count: remaining.length });
          }
          // Si ya no quedan slots, se borra todo el grupo
          continue;
        }
        if (g.repeatDays.length > 0) {
          next.push(g);
          continue;
        }
        next.push({
          ...g,
          slots: g.slots.map((s) => (s.id === ctx.slotId ? { ...s, enabled: false } : s)),
        });
      }
      return next;
    });
  }, []);

  const handleSnoozeAlarm = useCallback((ctx: RingingAlarmContext) => {
    setRinging(null);
    if (ctx.isTest) return;
    const snoozeDate = new Date(Date.now() + 5 * 60000);
    const sh = snoozeDate.getHours();
    const sm = snoozeDate.getMinutes();
    const snoozeGroup: AlarmGroup = {
      id: makeId('snooze'),
      label: `${ctx.label} (pospuesta)`,
      baseHour: sh,
      baseMinute: sm,
      count: 1,
      intervalMinutes: 5,
      repeatDays: [],
      slots: [
        {
          id: makeId('slot'),
          hour: sh,
          minute: sm,
          enabled: true,
          mathEnabled: ctx.mathEnabled,
          mathLevel: ctx.mathLevel,
          mathCount: ctx.mathCount,
        },
      ],
      heavySleeper: ctx.heavySleeper,
      deleteAfterRing: true,
      isQuick: false,
      volume: ctx.volume,
      vibrationEnabled: ctx.vibrationEnabled,
      toneId: ctx.toneId,
      toneUri: ctx.toneUri,
      createdAt: new Date().toISOString(),
    };
    setAlarms((prev) => [...prev, snoozeGroup]);
  }, []);

  const handleAddTask = useCallback((task: TaskItem) => {
    setTasks((prev) => [task, ...prev]);
  }, []);

  const handleUpdateTask = useCallback((updated: TaskItem) => {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  }, []);

  const handleDeleteTask = useCallback((taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  }, []);

  const handleCompleteTask = useCallback((taskId: string) => {
    setTasks((prev) => {
      const index = prev.findIndex((t) => t.id === taskId);
      if (index === -1) return prev;
      const removed = prev[index];
      setUndoTask({ task: removed, index });
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = setTimeout(() => setUndoTask(null), 4000);
      return prev.filter((t) => t.id !== taskId);
    });
  }, []);

  const handleUndoComplete = useCallback(() => {
    if (!undoTask) return;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setTasks((prev) => {
      const next = [...prev];
      const idx = Math.min(undoTask.index, next.length);
      next.splice(idx, 0, undoTask.task);
      return next;
    });
    setUndoTask(null);
  }, [undoTask]);

  const handleAddCustomTone = useCallback((tone: CustomTone) => {
    setCustomTones((prev) => [...prev, tone]);
  }, []);

  const handleDeleteCustomTone = useCallback((toneId: string) => {
    setCustomTones((prev) => prev.filter((t) => t.id !== toneId));
  }, []);

  const handleSaveEventPreset = useCallback((preset: EventStylePreset) => {
    setEventPresets((prev) => {
      const normName = preset.name.trim().toLowerCase();
      const idx = prev.findIndex(
        (p) =>
          p.name.trim().toLowerCase() === normName ||
          (p.emoji === preset.emoji && p.color === preset.color)
      );
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = { ...preset, id: prev[idx].id };
        return next;
      }
      return [...prev, preset];
    });
  }, []);

  const handleDeleteEventPreset = useCallback((presetId: string) => {
    setEventPresets((prev) => prev.filter((p) => p.id !== presetId));
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  if (!loaded) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Image source={appIconImg} style={styles.splashIcon} />
        <ActivityIndicator size="large" color={THEME.colors.card} style={{ marginTop: 14 }} />
      </SafeAreaView>
    );
  }

  const activeTabMeta = TAB_COLORS[currentTab];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setSettingsVisible(true)}
          style={styles.brandBtn}
        >
          <View style={styles.iconFrame}>
            <Image source={appIconImg} style={styles.headerIcon} />
          </View>
          <View>
            <Text style={styles.brandTitle}>LifeTracker</Text>
            <Text style={styles.brandHint}>Opciones ⚙️</Text>
          </View>
        </TouchableOpacity>

        <View style={[styles.tabPill, { backgroundColor: activeTabMeta.main }]}>
          <Text style={styles.tabPillText}>{activeTabMeta.label}</Text>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {currentTab === 'summary' && (
          <SummaryTab
            alarms={alarms}
            tasks={tasks}
            events={events}
            onNavigateTab={handleNavigateTab}
            onCompleteTask={handleCompleteTask}
          />
        )}
        {currentTab === 'alarms' && (
          <AlarmsTab
            alarms={alarms}
            settings={settings}
            customTones={customTones}
            onChangeAlarms={setAlarms}
            onAddCustomTone={handleAddCustomTone}
            onDeleteCustomTone={handleDeleteCustomTone}
            onTestAlarm={handleTestAlarm}
          />
        )}
        {currentTab === 'tasks' && (
          <TasksTab
            tasks={tasks}
            onAddTask={handleAddTask}
            onUpdateTask={handleUpdateTask}
            onDeleteTask={handleDeleteTask}
            onCompleteTask={handleCompleteTask}
          />
        )}
        {currentTab === 'calendar' && (
          <CalendarTab
            events={events}
            tasks={tasks}
            eventPresets={eventPresets}
            customTones={customTones}
            initialDate={calendarJumpDate}
            onChangeEvents={setEvents}
            onSaveEventPreset={handleSaveEventPreset}
            onDeleteEventPreset={handleDeleteEventPreset}
            onCompleteTask={handleCompleteTask}
          />
        )}
      </View>

      {undoTask && (
        <View style={[styles.undoWrap, { bottom: currentTab === 'tasks' ? 186 : 96 }]}>
          <View style={styles.undoCard}>
            <Text style={styles.undoText} numberOfLines={1}>
              Completada: {undoTask.task.text}
            </Text>
            <TouchableOpacity onPress={handleUndoComplete} style={styles.undoBtn}>
              <Text style={styles.undoBtnText}>DESHACER</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View style={styles.tabBarWrap}>
        <View style={styles.tabBar}>
          {TAB_ITEMS.map(({ key, icon, activeIcon }) => {
            const isActive = currentTab === key;
            const meta = TAB_COLORS[key];
            return (
              <TouchableOpacity
                key={key}
                activeOpacity={0.8}
                onPress={() => setCurrentTab(key)}
                style={[
                  styles.tabItem,
                  isActive && {
                    backgroundColor: meta.main,
                    borderWidth: 2,
                    borderColor: THEME.colors.ink,
                  },
                ]}
              >
                <Ionicons
                  name={isActive ? activeIcon : icon}
                  size={21}
                  color={THEME.colors.ink}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    isActive && { fontFamily: THEME.fonts.heading },
                  ]}
                  numberOfLines={1}
                >
                  {meta.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <SettingsModal
        visible={settingsVisible}
        settings={settings}
        onClose={() => setSettingsVisible(false)}
        onUpdateSettings={handleUpdateSettings}
      />

      <RingingAlarmModal
        ringing={ringing}
        onDismiss={handleDismissAlarm}
        onSnooze={handleSnoozeAlarm}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.bg },
  splashIcon: {
    width: 110,
    height: 110,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: THEME.colors.ink,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
  },
  brandBtn: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconFrame: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderColor: THEME.colors.ink,
    overflow: 'hidden',
    backgroundColor: '#f5c400',
  },
  headerIcon: { width: '100%', height: '100%', resizeMode: 'cover' },
  brandTitle: {
    fontFamily: THEME.fonts.display,
    fontSize: 22,
    color: THEME.colors.card,
    textShadowColor: THEME.colors.ink,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
  },
  brandHint: {
    fontFamily: THEME.fonts.bodyBold,
    fontSize: 10.5,
    color: THEME.colors.yellowSoft,
    marginTop: -2,
  },
  tabPill: {
    borderRadius: 999,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  tabPillText: { fontFamily: THEME.fonts.heading, fontSize: 12.5, color: THEME.colors.ink },
  undoWrap: { position: 'absolute', left: 16, right: 16, zIndex: 50 },
  undoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: THEME.colors.ink,
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: THEME.colors.yellowBright,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
  },
  undoText: { flex: 1, fontFamily: THEME.fonts.bodyBold, fontSize: 13, color: THEME.colors.white },
  undoBtn: {
    backgroundColor: THEME.colors.yellowBright,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  undoBtnText: { fontFamily: THEME.fonts.heading, fontSize: 11.5, color: THEME.colors.ink },
  tabBarWrap: { position: 'absolute', bottom: 14, left: 14, right: 14 },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.card,
    borderRadius: 999,
    borderWidth: 2.5,
    borderBottomWidth: 6,
    borderColor: THEME.colors.ink,
    padding: 6,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 999,
  },
  tabLabel: { fontFamily: THEME.fonts.bodyBold, fontSize: 10.5, color: THEME.colors.ink, marginTop: 1 },
});
