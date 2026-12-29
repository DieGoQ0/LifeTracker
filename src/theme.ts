import { ReminderOffset } from './types';

export const THEME = {
  colors: {
    // Fondo amarillo dorado
    bg: '#9e8200',
    bgDeep: '#7d6600',
    bgLight: '#b89800',

    // Superficies crema estilo pegatina cartoon
    card: '#fff7db',
    cardAlt: '#ffefc2',
    modal: '#fff5cc',
    input: '#ffffff',

    // Tinta cálida oscura (bordes gruesos y texto principal sobre crema)
    ink: '#2b1e00',
    inkSoft: '#6b5300',
    inkMuted: '#8a7338',
    white: '#ffffff',

    // Paleta "Chicle / Bubblegum" por apartado
    summary: '#ff9f43',
    summarySoft: '#ffe5c4',
    summaryDark: '#c96f16',

    alarms: '#ff6fb5',
    alarmsSoft: '#ffd6ea',
    alarmsDark: '#c93c80',

    tasks: '#3ddc97',
    tasksSoft: '#d1fae5',
    tasksDark: '#199d65',

    calendar: '#4cc9f0',
    calendarSoft: '#d2f4ff',
    calendarDark: '#1e90b8',

    purple: '#b388ff',
    purpleSoft: '#ede2ff',
    danger: '#ff595e',
    dangerSoft: '#ffd8da',
    yellowBright: '#ffe14d',
    yellowSoft: '#fff6b8',
  },
  fonts: {
    display: 'Fredoka_700Bold',
    heading: 'Fredoka_600SemiBold',
    semi: 'Fredoka_500Medium',
    body: 'Nunito_600SemiBold',
    bodyBold: 'Nunito_800ExtraBold',
    bodyReg: 'Nunito_500Medium',
  },
  radius: {
    sm: 12,
    md: 18,
    lg: 24,
    xl: 30,
    pill: 999,
  },
} as const;

export const TAB_COLORS = {
  summary: { main: THEME.colors.summary, soft: THEME.colors.summarySoft, label: 'Resumen' },
  alarms: { main: THEME.colors.alarms, soft: THEME.colors.alarmsSoft, label: 'Alarmas' },
  tasks: { main: THEME.colors.tasks, soft: THEME.colors.tasksSoft, label: 'Tareas' },
  calendar: { main: THEME.colors.calendar, soft: THEME.colors.calendarSoft, label: 'Calendario' },
} as const;

export const EVENT_COLORS = [
  '#ff6fb5', // Rosa chicle
  '#ff595e', // Coral rojo
  '#ff8c42', // Naranja vivo
  '#ffb703', // Ámbar
  '#ffe14d', // Amarillo vivo
  '#aacc00', // Lima
  '#3ddc97', // Verde menta
  '#2ec4b6', // Turquesa
  '#4cc9f0', // Azul cielo
  '#4895ef', // Azul brillante
  '#70a1ff', // Azul pastel
  '#9b5de5', // Violeta
  '#b388ff', // Lila
  '#f15bb5', // Magenta
  '#f78c6b', // Salmón
  '#a8dadc', // Menta suave
];

export const EVENT_EMOJIS = [
  '🎂', '📅', '⭐', '🎉', '🏥', '✈️',
  '💍', '📚', '💳', '🎮', '🎬', '❤️',
];

export const REMINDER_OFFSET_META: Record<
  ReminderOffset,
  { label: string; short: string; daysBefore: number }
> = {
  same_day: { label: 'Mismo día', short: 'Hoy', daysBefore: 0 },
  '1_day': { label: '1 día antes', short: '-1d', daysBefore: 1 },
  '2_days': { label: '2 días antes', short: '-2d', daysBefore: 2 },
  '3_days': { label: '3 días antes', short: '-3d', daysBefore: 3 },
  '5_days': { label: '5 días antes', short: '-5d', daysBefore: 5 },
  '1_week': { label: '1 semana antes', short: '-1sem', daysBefore: 7 },
  '2_weeks': { label: '2 semanas antes', short: '-2sem', daysBefore: 14 },
  '1_month': { label: '1 mes antes', short: '-1mes', daysBefore: 30 },
};

export const REMINDER_OFFSET_KEYS: ReminderOffset[] = [
  'same_day',
  '1_day',
  '2_days',
  '3_days',
  '5_days',
  '1_week',
  '2_weeks',
  '1_month',
];
