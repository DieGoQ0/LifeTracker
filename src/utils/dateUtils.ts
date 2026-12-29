import { AlarmSlot, CalendarEvent } from '../types';

export const DAY_SHORT_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const DAY_LETTER_MONDAY = [
  { day: 1, label: 'L' },
  { day: 2, label: 'M' },
  { day: 3, label: 'X' },
  { day: 4, label: 'J' },
  { day: 5, label: 'V' },
  { day: 6, label: 'S' },
  { day: 0, label: 'D' },
];

export const MONTH_NAMES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export const MONTH_SHORT_ES = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

export type TimeWindowKey = 'dawn' | 'morning' | 'afternoon' | 'night';

export const TIME_WINDOWS: { key: TimeWindowKey; label: string; emoji: string; range: string }[] = [
  { key: 'dawn', label: 'Madrugada', emoji: '🌙', range: '00:00 – 05:59' },
  { key: 'morning', label: 'Mañana', emoji: '🌅', range: '06:00 – 11:59' },
  { key: 'afternoon', label: 'Tarde', emoji: '☀️', range: '12:00 – 17:59' },
  { key: 'night', label: 'Noche', emoji: '🌆', range: '18:00 – 23:59' },
];

export function makeId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export function formatTime(hour: number, minute: number): string {
  return `${pad2(hour)}:${pad2(minute)}`;
}

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map((v) => parseInt(v, 10));
  return new Date(y || 2026, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = parseISODate(fromIso);
  const b = parseISODate(toIso);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function formatShortDate(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getDate()} ${MONTH_SHORT_ES[d.getMonth()]}`;
}

export function formatDayHeader(iso: string, todayIso = toISODate(new Date())): string {
  const diff = daysBetween(todayIso, iso);
  const d = parseISODate(iso);
  const base = `${DAY_SHORT_ES[d.getDay()]} ${d.getDate()} ${MONTH_SHORT_ES[d.getMonth()]}`;
  if (diff === 0) return `HOY · ${base}`;
  if (diff === 1) return `MAÑANA · ${base}`;
  if (diff === -1) return `AYER · ${base}`;
  return base.toUpperCase();
}

export function formatRepeatDays(days: number[]): string {
  if (!days || days.length === 0) return 'Una vez';
  if (days.length === 7) return 'Todos los días';
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.join(',') === '1,2,3,4,5') return 'Lun – Vie';
  if (sorted.join(',') === '0,6') return 'Fin de semana';
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order
    .filter((d) => days.includes(d))
    .map((d) => DAY_SHORT_ES[d])
    .join(', ');
}

export function getTimeWindowForHour(hour: number): TimeWindowKey {
  if (hour >= 0 && hour < 6) return 'dawn';
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'night';
}

export function generateAlarmSlots(
  baseHour: number,
  baseMinute: number,
  count: number,
  intervalMinutes: number,
  enabled = true,
  existingSlots?: AlarmSlot[]
): AlarmSlot[] {
  const safeCount = Math.max(1, Math.min(8, Math.floor(count)));
  const safeInterval = Math.max(1, Math.min(120, Math.floor(intervalMinutes)));
  const startTotal = baseHour * 60 + baseMinute;
  const slots: AlarmSlot[] = [];

  for (let i = 0; i < safeCount; i++) {
    const total = (startTotal + i * safeInterval) % 1440;
    const h = Math.floor(total / 60);
    const m = total % 60;
    const prev = existingSlots && existingSlots[i];
    slots.push({
      id: prev?.id || makeId('slot'),
      hour: h,
      minute: m,
      enabled,
      mathEnabled: prev ? !!prev.mathEnabled : false,
      mathLevel: prev ? prev.mathLevel : 3,
      mathCount: prev ? prev.mathCount : 2,
    });
  }
  return slots;
}

export function getNextTriggerDateForSlot(
  hour: number,
  minute: number,
  repeatDays: number[],
  now = new Date()
): Date {
  const candidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hour,
    minute,
    0,
    0
  );

  if (!repeatDays || repeatDays.length === 0) {
    if (candidate.getTime() <= now.getTime()) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return candidate;
  }

  for (let i = 0; i < 8; i++) {
    const test = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + i,
      hour,
      minute,
      0,
      0
    );
    if (repeatDays.includes(test.getDay()) && test.getTime() > now.getTime()) {
      return test;
    }
  }
  return candidate;
}

export function formatCountdownToSlot(
  hour: number,
  minute: number,
  repeatDays: number[],
  now = new Date()
): string {
  const target = getNextTriggerDateForSlot(hour, minute, repeatDays, now);
  const diffMin = Math.max(0, Math.round((target.getTime() - now.getTime()) / 60000));
  if (diffMin < 1) return 'Suena en menos de 1 min';
  const days = Math.floor(diffMin / 1440);
  const hours = Math.floor((diffMin % 1440) / 60);
  const mins = diffMin % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} d`);
  if (hours > 0) parts.push(`${hours} h`);
  if (mins > 0) parts.push(`${mins} min`);
  return `Suena en ${parts.join(' ')}`;
}

export function getMonthGrid(year: number, month: number): (string | null)[] {
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (string | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(`${year}-${pad2(month + 1)}-${pad2(day)}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function eventOccursOnDate(event: CalendarEvent, isoDate: string): boolean {
  if (!event.repeatYearly) return event.date === isoDate;
  const [, em, ed] = event.date.split('-');
  const [, tm, td] = isoDate.split('-');
  return em === tm && ed === td;
}

export function getNextOccurrenceForEvent(event: CalendarEvent, fromIso = toISODate(new Date())): string | null {
  if (!event.repeatYearly) {
    return daysBetween(fromIso, event.date) >= 0 ? event.date : null;
  }
  const from = parseISODate(fromIso);
  const [, em, ed] = event.date.split('-').map((n) => parseInt(n, 10));
  let year = from.getFullYear();
  let candidate = `${year}-${pad2(em)}-${pad2(ed)}`;
  if (daysBetween(fromIso, candidate) < 0) {
    year += 1;
    candidate = `${year}-${pad2(em)}-${pad2(ed)}`;
  }
  return candidate;
}
