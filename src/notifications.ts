import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { REMINDER_OFFSET_META } from './theme';
import { AlarmGroup, AppSettings, CalendarEvent, ReminderOffset, TaskItem } from './types';
import {
  addDays,
  formatTime,
  getNextOccurrenceForEvent,
  getNextTriggerDateForSlot,
  parseISODate,
  toISODate,
} from './utils/dateUtils';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch (e) {
  console.log('Notification handler init skipped:', e);
}

export async function requestNotificationPermissions(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('lifetracker-alerts', {
        name: 'Alarmas y Recordatorios',
        importance: Notifications.AndroidImportance.MAX,
        lightColor: '#ffe14d',
        sound: 'default',
      });
    }
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.status === 'granted';
  } catch (e) {
    console.log('Notification permission check info:', e);
    return false;
  }
}

export async function sendTestNotification(): Promise<boolean> {
  try {
    const granted = await requestNotificationPermissions();
    if (!granted) return false;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '⏰ Prueba de aviso',
        body: 'Las notificaciones locales están funcionando correctamente.',
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(Date.now() + 2000),
      },
    });
    return true;
  } catch (e) {
    console.log('Test notification skipped:', e);
    return false;
  }
}

export async function syncAllNotifications(
  alarms: AlarmGroup[],
  tasks: TaskItem[],
  events: CalendarEvent[],
  settings: AppSettings
): Promise<void> {
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== 'granted') return;

    await Notifications.cancelAllScheduledNotificationsAsync();
    const now = new Date();
    const todayIso = toISODate(now);
    const maxHorizonMs = 31 * 86400000;

    let scheduledCount = 0;
    const MAX_SCHEDULED = 55;

    const scheduleAt = async (date: Date, title: string, body: string) => {
      if (scheduledCount >= MAX_SCHEDULED) return;
      const diff = date.getTime() - now.getTime();
      if (diff <= 3000 || diff > maxHorizonMs) return;
      await Notifications.scheduleNotificationAsync({
        content: { title, body, sound: 'default' },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
        },
      });
      scheduledCount += 1;
    };

    // 1. Alarmas activas
    for (const group of alarms) {
      for (const slot of group.slots) {
        if (!slot.enabled) continue;
        const triggerDate = getNextTriggerDateForSlot(slot.hour, slot.minute, group.repeatDays, now);
        const label = group.label?.trim() || (group.isQuick ? 'Alarma rápida' : 'Alarma');
        const extra = slot.mathEnabled ? ' · Reto matemático' : '';
        await scheduleAt(
          triggerDate,
          `⏰ ${formatTime(slot.hour, slot.minute)} — ${label}`,
          `${group.slots.length > 1 ? `Grupo de ${group.slots.length} alarmas` : 'Alarma activa'}${extra}`
        );
      }
    }

    // 2. Tareas no fijadas con fecha para auto-fijado
    for (const task of tasks) {
      if (!task.dueDate || task.pinned) continue;
      const d = parseISODate(task.dueDate);
      d.setHours(9, 0, 0, 0);
      await scheduleAt(d, '📌 Tarea fijada hoy', task.text);
    }

    // 3. Eventos de calendario con avisos múltiples (hora predeterminada 00:00) y alarma opcional
    for (const ev of events) {
      const nextIso = getNextOccurrenceForEvent(ev, todayIso);
      if (!nextIso) continue;
      const [h, m] = (ev.time || `${settings.defaultReminderHour}:00`)
        .split(':')
        .map((v) => parseInt(v, 10));
      const offsets: ReminderOffset[] = Array.isArray(ev.reminders) ? ev.reminders : [];

      for (const off of offsets) {
        const meta = REMINDER_OFFSET_META[off];
        if (!meta) continue;
        const remindIso = addDays(nextIso, -meta.daysBefore);
        const d = parseISODate(remindIso);
        d.setHours(isNaN(h) ? settings.defaultReminderHour : h, isNaN(m) ? 0 : m, 0, 0);
        const whenTxt = meta.daysBefore === 0 ? 'Es hoy' : `En ${meta.label.replace(' antes', '')}`;
        await scheduleAt(d, `${ev.emoji} ${ev.title}`, `${whenTxt} (${nextIso})`);
      }

      if (ev.alarmEnabled) {
        const [ah, am] = (ev.alarmTime || '09:00').split(':').map((v) => parseInt(v, 10));
        const ad = parseISODate(nextIso);
        ad.setHours(isNaN(ah) ? 9 : ah, isNaN(am) ? 0 : am, 0, 0);
        await scheduleAt(ad, `⏰ ${ev.emoji} ${ev.title}`, 'Alarma de evento');
      }
    }
  } catch (e) {
    console.log('syncAllNotifications skipped:', e);
  }
}
