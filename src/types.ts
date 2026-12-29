export type TabKey = 'summary' | 'alarms' | 'tasks' | 'calendar';

export interface CustomTone {
  id: string;
  name: string;
  uri: string;
}

export interface AlarmSlot {
  id: string;
  hour: number;
  minute: number;
  enabled: boolean;
  mathEnabled: boolean;
  mathLevel: number; // 1..6 (barra)
  mathCount: number; // 1..10 (barra)
}

export interface AlarmGroup {
  id: string;
  label: string;
  baseHour: number;
  baseMinute: number;
  count: number;
  intervalMinutes: number;
  repeatDays: number[]; // 0=Dom, 1=Lun .. 6=Sáb
  slots: AlarmSlot[];
  heavySleeper: boolean; // Solo impide apagar el grupo de golpe y desactiva posponer
  deleteAfterRing: boolean; // Se borra al sonar en vez de quedar inactiva
  isQuick?: boolean; // Alarma rápida: 1 vez, siempre activa, se borra al sonar, no editable
  volume: number; // 0..100
  vibrationEnabled: boolean; // Cuando está activa siempre es fuerte
  toneId: string;
  toneName?: string;
  toneUri?: string | null;
  createdAt: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  text: string;
  note?: string;
  pinned: boolean;
  dueDate?: string | null; // YYYY-MM-DD: día en el que pasa de no fijada a fijada automáticamente
  checklist?: ChecklistItem[];
  createdAt: string;
}

export type ReminderOffset =
  | 'same_day'
  | '1_day'
  | '2_days'
  | '3_days'
  | '5_days'
  | '1_week'
  | '2_weeks'
  | '1_month';

export interface EventStylePreset {
  id: string;
  name: string;
  emoji: string;
  color: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string | null; // HH:MM (predeterminado '00:00')
  emoji: string;
  color: string;
  styleName?: string;
  repeatYearly: boolean;
  reminders: ReminderOffset[];
  note?: string;
  alarmEnabled?: boolean;
  alarmTime?: string | null; // HH:MM
  alarmVolume?: number; // 0..100
  alarmVibration?: boolean;
  alarmToneId?: string;
  alarmToneName?: string;
  alarmToneUri?: string | null;
  createdAt: string;
}

export interface AppSettings {
  allowGroupMasterOff: boolean;
  defaultReminderHour: number; // 0 => 00:00
}

export const DEFAULT_SETTINGS: AppSettings = {
  allowGroupMasterOff: false,
  defaultReminderHour: 0,
};

export interface RingingAlarmContext {
  groupId: string;
  slotId: string;
  hour: number;
  minute: number;
  label: string;
  isTest: boolean;
  isQuick: boolean;
  deleteAfterRing: boolean;
  slotIndex: number;
  totalSlots: number;
  nextSlotTime?: string;
  heavySleeper: boolean;
  mathEnabled: boolean;
  mathLevel: number;
  mathCount: number;
  volume: number;
  vibrationEnabled: boolean;
  toneId: string;
  toneUri?: string | null;
}
