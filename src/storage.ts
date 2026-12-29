import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AlarmGroup,
  AppSettings,
  CalendarEvent,
  CustomTone,
  DEFAULT_SETTINGS,
  EventStylePreset,
  TaskItem,
} from './types';

const KEYS = {
  alarms: '@lifetracker_alarms_v1',
  tasks: '@lifetracker_tasks_v1',
  events: '@lifetracker_events_v1',
  settings: '@lifetracker_settings_v1',
  customTones: '@lifetracker_tones_v1',
  eventPresets: '@lifetracker_event_presets_v1',
} as const;

function legacyDiffToLevel(diff?: string): number {
  if (diff === 'easy') return 2;
  if (diff === 'hard') return 5;
  return 3;
}

function normalizeAlarm(raw: any): AlarmGroup {
  const legacyMathEnabled = !!raw.mathEnabled;
  const legacyLevel = legacyDiffToLevel(raw.mathDifficulty);
  const legacyCount = typeof raw.mathCount === 'number' ? raw.mathCount : 2;

  const slots = Array.isArray(raw.slots)
    ? raw.slots.map((s: any) => ({
        id: String(s.id),
        hour: Number(s.hour) || 0,
        minute: Number(s.minute) || 0,
        enabled: !!s.enabled,
        mathEnabled: typeof s.mathEnabled === 'boolean' ? s.mathEnabled : legacyMathEnabled,
        mathLevel:
          typeof s.mathLevel === 'number'
            ? Math.max(1, Math.min(6, Math.round(s.mathLevel)))
            : legacyLevel,
        mathCount:
          typeof s.mathCount === 'number'
            ? Math.max(1, Math.min(10, Math.round(s.mathCount)))
            : legacyCount,
      }))
    : [];

  return {
    id: String(raw.id),
    label: typeof raw.label === 'string' ? raw.label : '',
    baseHour: Number(raw.baseHour) || 0,
    baseMinute: Number(raw.baseMinute) || 0,
    count: Math.max(1, slots.length || Number(raw.count) || 1),
    intervalMinutes: Math.max(1, Number(raw.intervalMinutes) || 5),
    repeatDays: Array.isArray(raw.repeatDays) ? raw.repeatDays : [],
    slots,
    heavySleeper: !!raw.heavySleeper,
    deleteAfterRing: !!raw.deleteAfterRing || !!raw.isQuick,
    isQuick: !!raw.isQuick,
    volume: typeof raw.volume === 'number' ? Math.max(0, Math.min(100, raw.volume)) : 80,
    vibrationEnabled: typeof raw.vibrationEnabled === 'boolean' ? raw.vibrationEnabled : true,
    toneId: typeof raw.toneId === 'string' && raw.toneId ? raw.toneId : 'clasico',
    toneName: typeof raw.toneName === 'string' ? raw.toneName : undefined,
    toneUri: raw.toneUri || null,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

function normalizeEvent(raw: any): CalendarEvent {
  let defaultEmoji = '📅';
  let defaultColor = '#4cc9f0';
  if (raw.type === 'birthday') {
    defaultEmoji = '🎂';
    defaultColor = '#ff6fb5';
  } else if (raw.type === 'reminder') {
    defaultEmoji = '⭐';
    defaultColor = '#b388ff';
  }

  return {
    id: String(raw.id),
    title: typeof raw.title === 'string' ? raw.title : '',
    date: typeof raw.date === 'string' ? raw.date : '',
    time: raw.time || '00:00',
    emoji: typeof raw.emoji === 'string' && raw.emoji ? raw.emoji : defaultEmoji,
    color: typeof raw.color === 'string' && raw.color ? raw.color : defaultColor,
    styleName: typeof raw.styleName === 'string' ? raw.styleName : undefined,
    repeatYearly: !!raw.repeatYearly,
    reminders: Array.isArray(raw.reminders) ? raw.reminders : [],
    note: raw.note || undefined,
    alarmEnabled: !!raw.alarmEnabled,
    alarmTime: typeof raw.alarmTime === 'string' && raw.alarmTime ? raw.alarmTime : '09:00',
    alarmVolume: typeof raw.alarmVolume === 'number' ? Math.max(0, Math.min(100, raw.alarmVolume)) : 80,
    alarmVibration: typeof raw.alarmVibration === 'boolean' ? raw.alarmVibration : true,
    alarmToneId: typeof raw.alarmToneId === 'string' && raw.alarmToneId ? raw.alarmToneId : 'clasico',
    alarmToneName: typeof raw.alarmToneName === 'string' ? raw.alarmToneName : undefined,
    alarmToneUri: raw.alarmToneUri || null,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

function normalizeTask(raw: any): TaskItem {
  return {
    id: String(raw.id),
    text: typeof raw.text === 'string' ? raw.text : '',
    note: typeof raw.note === 'string' && raw.note.trim() ? raw.note : undefined,
    pinned: !!raw.pinned,
    dueDate: raw.dueDate || null,
    checklist: Array.isArray(raw.checklist) && raw.checklist.length > 0 ? raw.checklist : undefined,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

export async function loadAllData(): Promise<{
  alarms: AlarmGroup[];
  tasks: TaskItem[];
  events: CalendarEvent[];
  settings: AppSettings;
  customTones: CustomTone[];
  eventPresets: EventStylePreset[];
}> {
  try {
    const [rawAlarms, rawTasks, rawEvents, rawSettings, rawTones, rawPresets] = await Promise.all([
      AsyncStorage.getItem(KEYS.alarms),
      AsyncStorage.getItem(KEYS.tasks),
      AsyncStorage.getItem(KEYS.events),
      AsyncStorage.getItem(KEYS.settings),
      AsyncStorage.getItem(KEYS.customTones),
      AsyncStorage.getItem(KEYS.eventPresets),
    ]);

    const parsedAlarms = rawAlarms ? JSON.parse(rawAlarms) : [];
    const parsedTasks = rawTasks ? JSON.parse(rawTasks) : [];
    const parsedEvents = rawEvents ? JSON.parse(rawEvents) : [];
    const parsedSettings = rawSettings ? JSON.parse(rawSettings) : {};

    return {
      alarms: Array.isArray(parsedAlarms) ? parsedAlarms.map(normalizeAlarm) : [],
      tasks: Array.isArray(parsedTasks) ? parsedTasks.map(normalizeTask) : [],
      events: Array.isArray(parsedEvents) ? parsedEvents.map(normalizeEvent) : [],
      settings: {
        allowGroupMasterOff:
          typeof parsedSettings.allowGroupMasterOff === 'boolean'
            ? parsedSettings.allowGroupMasterOff
            : DEFAULT_SETTINGS.allowGroupMasterOff,
        defaultReminderHour:
          typeof parsedSettings.defaultReminderHour === 'number'
            ? parsedSettings.defaultReminderHour
            : DEFAULT_SETTINGS.defaultReminderHour,
      },
      customTones: rawTones ? JSON.parse(rawTones) : [],
      eventPresets: rawPresets ? JSON.parse(rawPresets) : [],
    };
  } catch (e) {
    console.error('Error loading LifeTracker data:', e);
    return {
      alarms: [],
      tasks: [],
      events: [],
      settings: DEFAULT_SETTINGS,
      customTones: [],
      eventPresets: [],
    };
  }
}

export async function saveAlarms(alarms: AlarmGroup[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.alarms, JSON.stringify(alarms));
  } catch (e) {
    console.error('Error saving alarms:', e);
  }
}

export async function saveTasks(tasks: TaskItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.tasks, JSON.stringify(tasks));
  } catch (e) {
    console.error('Error saving tasks:', e);
  }
}

export async function saveEvents(events: CalendarEvent[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.events, JSON.stringify(events));
  } catch (e) {
    console.error('Error saving events:', e);
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch (e) {
    console.error('Error saving settings:', e);
  }
}

export async function saveCustomTones(tones: CustomTone[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.customTones, JSON.stringify(tones));
  } catch (e) {
    console.error('Error saving custom tones:', e);
  }
}

export async function saveEventPresets(presets: EventStylePreset[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.eventPresets, JSON.stringify(presets));
  } catch (e) {
    console.error('Error saving event presets:', e);
  }
}
