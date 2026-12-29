import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { THEME } from '../theme';
import { AlarmGroup, CalendarEvent, TabKey, TaskItem } from '../types';
import {
  addDays,
  daysBetween,
  eventOccursOnDate,
  formatDayHeader,
  formatTime,
  getNextOccurrenceForEvent,
  parseISODate,
  toISODate,
} from '../utils/dateUtils';
import { BubbleCard } from './BubbleCard';

interface SummaryTabProps {
  alarms: AlarmGroup[];
  tasks: TaskItem[];
  events: CalendarEvent[];
  onNavigateTab: (tab: TabKey, extra?: { date?: string }) => void;
  onCompleteTask: (taskId: string) => void;
}

interface AgendaItem {
  id: string;
  kind: 'alarm' | 'task' | 'event';
  sortTime: string;
  timeLabel: string;
  title: string;
  subtitle?: string;
  badgeColor: string;
  badgeEmoji: string;
  taskId?: string;
  dateIso: string;
  isMath?: boolean;
  isHeavy?: boolean;
}

export function SummaryTab({
  alarms,
  tasks,
  events,
  onNavigateTab,
  onCompleteTask,
}: SummaryTabProps) {
  const [showPinned, setShowPinned] = useState(true);
  const todayIso = toISODate(new Date());

  const stats = useMemo(() => {
    let activeAlarmCount = 0;
    alarms.forEach((g) => {
      g.slots.forEach((s) => {
        if (s.enabled) activeAlarmCount += 1;
      });
    });

    let nextEventLabel = '—';
    let bestDiff = 9999;
    events.forEach((ev) => {
      const nextIso = getNextOccurrenceForEvent(ev, todayIso);
      if (!nextIso) return;
      const diff = daysBetween(todayIso, nextIso);
      if (diff >= 0 && diff < bestDiff) {
        bestDiff = diff;
        if (diff === 0) nextEventLabel = 'Hoy';
        else if (diff === 1) nextEventLabel = 'Mañana';
        else nextEventLabel = `${diff} d`;
      }
    });

    return {
      activeAlarmCount,
      taskCount: tasks.length,
      nextEventLabel,
    };
  }, [alarms, tasks, events, todayIso]);

  const pinnedTasks = useMemo(() => tasks.filter((t) => t.pinned), [tasks]);

  const daySections = useMemo(() => {
    const sections: { iso: string; items: AgendaItem[] }[] = [];
    const datesSet = new Set<string>();

    for (let i = 0; i <= 14; i++) {
      datesSet.add(addDays(todayIso, i));
    }
    tasks.forEach((t) => {
      if (t.dueDate && !t.pinned) {
        const diff = daysBetween(todayIso, t.dueDate);
        if (diff >= 0 && diff <= 30) datesSet.add(t.dueDate);
      }
    });
    events.forEach((ev) => {
      const nextIso = getNextOccurrenceForEvent(ev, todayIso);
      if (nextIso && daysBetween(todayIso, nextIso) <= 30) {
        datesSet.add(nextIso);
      }
    });

    const sortedDates = Array.from(datesSet).sort();

    sortedDates.forEach((iso) => {
      const d = parseISODate(iso);
      const dayOfWeek = d.getDay();
      const diff = daysBetween(todayIso, iso);
      const items: AgendaItem[] = [];

      // Eventos de calendario
      events.forEach((ev) => {
        if (!eventOccursOnDate(ev, iso)) return;
        const alarmTxt = ev.alarmEnabled ? `⏰ ${ev.alarmTime || '09:00'}` : undefined;
        const subParts = [ev.note || ev.styleName, alarmTxt].filter(Boolean);
        items.push({
          id: `ev-${ev.id}-${iso}`,
          kind: 'event',
          sortTime: ev.alarmEnabled ? (ev.alarmTime || '09:00') : (ev.time || '00:00'),
          timeLabel: ev.alarmEnabled ? `⏰ ${ev.alarmTime || '09:00'}` : (ev.time || '00:00'),
          title: ev.title,
          subtitle: subParts.length > 0 ? subParts.join(' · ') : undefined,
          badgeColor: ev.color || THEME.colors.calendar,
          badgeEmoji: ev.emoji || '📅',
          dateIso: iso,
        });
      });

      // Tareas no fijadas programadas para fijarse en este día
      tasks.forEach((t) => {
        if (t.pinned || t.dueDate !== iso) return;
        const isList = !!(t.checklist && t.checklist.length > 0);
        const sub = isList
          ? `Lista (${t.checklist!.filter((c) => c.done).length}/${t.checklist!.length})`
          : t.note || 'Pasa a fijadas';
        items.push({
          id: `task-${t.id}`,
          kind: 'task',
          sortTime: '23:58',
          timeLabel: 'Auto-fijar',
          title: t.text,
          subtitle: sub,
          badgeColor: THEME.colors.tasks,
          badgeEmoji: '📌',
          taskId: t.id,
          dateIso: iso,
        });
      });

      // Alarmas activas (hoy + próximos 6 días)
      if (diff >= 0 && diff <= 6) {
        alarms.forEach((group) => {
          const runsToday =
            group.repeatDays.length === 0
              ? diff === 0
              : group.repeatDays.includes(dayOfWeek);
          if (!runsToday) return;

          const activeSlots = group.slots.filter((s) => s.enabled);
          if (activeSlots.length === 0) return;

          const anyMath = activeSlots.some((s) => s.mathEnabled);

          if (activeSlots.length === 1) {
            const s = activeSlots[0];
            const tStr = formatTime(s.hour, s.minute);
            items.push({
              id: `alarm-${group.id}-${s.id}-${iso}`,
              kind: 'alarm',
              sortTime: tStr,
              timeLabel: tStr,
              title: group.label?.trim() || (group.isQuick ? 'Alarma rápida' : 'Alarma'),
              subtitle: group.slots.length > 1 ? `Grupo (${activeSlots.length}/${group.slots.length})` : undefined,
              badgeColor: THEME.colors.alarms,
              badgeEmoji: group.isQuick ? '⚡' : '⏰',
              dateIso: iso,
              isMath: anyMath,
              isHeavy: group.heavySleeper,
            });
          } else {
            const sortedSlots = [...activeSlots].sort(
              (a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)
            );
            const first = formatTime(sortedSlots[0].hour, sortedSlots[0].minute);
            const last = formatTime(
              sortedSlots[sortedSlots.length - 1].hour,
              sortedSlots[sortedSlots.length - 1].minute
            );
            items.push({
              id: `alarm-grp-${group.id}-${iso}`,
              kind: 'alarm',
              sortTime: first,
              timeLabel: first,
              title: group.label?.trim() || 'Grupo de alarmas',
              subtitle: `${activeSlots.length} alarmas: ${first} → ${last}`,
              badgeColor: THEME.colors.alarms,
              badgeEmoji: '⏰',
              dateIso: iso,
              isMath: anyMath,
              isHeavy: group.heavySleeper,
            });
          }
        });
      }

      if (items.length > 0) {
        items.sort((a, b) => a.sortTime.localeCompare(b.sortTime));
        sections.push({ iso, items });
      }
    });

    return sections;
  }, [alarms, tasks, events, todayIso]);

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 120 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Cabecera resumen sin sol ni caramelo */}
      <BubbleCard color={THEME.colors.card} style={{ marginBottom: 16 }}>
        <View style={{ marginBottom: 14 }}>
          <Text style={styles.heroTitle}>Resumen</Text>
          <Text style={styles.heroSub}>{formatDayHeader(todayIso, todayIso)}</Text>
        </View>

        <View style={styles.statRow}>
          <TouchableOpacity
            onPress={() => onNavigateTab('alarms')}
            activeOpacity={0.8}
            style={[styles.statPill, { backgroundColor: THEME.colors.alarmsSoft }]}
          >
            <Text style={[styles.statNum, { color: THEME.colors.alarmsDark }]}>
              {stats.activeAlarmCount}
            </Text>
            <Text style={styles.statLabel}>Alarmas</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => onNavigateTab('tasks')}
            activeOpacity={0.8}
            style={[styles.statPill, { backgroundColor: THEME.colors.tasksSoft }]}
          >
            <Text style={[styles.statNum, { color: THEME.colors.tasksDark }]}>
              {stats.taskCount}
            </Text>
            <Text style={styles.statLabel}>Tareas</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => onNavigateTab('calendar')}
            activeOpacity={0.8}
            style={[styles.statPill, { backgroundColor: THEME.colors.calendarSoft }]}
          >
            <Text style={[styles.statNum, { color: THEME.colors.calendarDark, fontSize: 16 }]}>
              {stats.nextEventLabel}
            </Text>
            <Text style={styles.statLabel}>Próx. fecha</Text>
          </TouchableOpacity>
        </View>
      </BubbleCard>

      {/* Tareas fijadas */}
      {pinnedTasks.length > 0 && (
        <BubbleCard color={THEME.colors.yellowSoft} style={{ marginBottom: 16 }} contentStyle={{ padding: 14 }}>
          <TouchableOpacity
            onPress={() => setShowPinned((v) => !v)}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Text style={styles.sectionMiniTitle}>
              📌 FIJADAS ({pinnedTasks.length})
            </Text>
            <Ionicons
              name={showPinned ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={THEME.colors.ink}
            />
          </TouchableOpacity>
          {showPinned && (
            <View style={{ marginTop: 10, gap: 8 }}>
              {pinnedTasks.map((t) => (
                <View key={t.id} style={styles.pinnedRow}>
                  <TouchableOpacity
                    onPress={() => onCompleteTask(t.id)}
                    style={styles.miniCheck}
                    hitSlop={6}
                  />
                  <TouchableOpacity style={{ flex: 1 }} onPress={() => onNavigateTab('tasks')}>
                    <Text style={styles.pinnedText} numberOfLines={2}>
                      {t.text}
                      {t.checklist && t.checklist.length > 0
                        ? ` (${t.checklist.filter((c) => c.done).length}/${t.checklist.length})`
                        : ''}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </BubbleCard>
      )}

      {/* Agenda día a día */}
      {daySections.length === 0 ? (
        <BubbleCard color={THEME.colors.card} contentStyle={{ alignItems: 'center', paddingVertical: 30 }}>
          <Text style={styles.emptyTitle}>Sin eventos próximos</Text>
          <Text style={styles.emptySub}>
            No hay alarmas activas, tareas con fecha ni eventos registrados.
          </Text>
        </BubbleCard>
      ) : (
        daySections.map((section) => {
          const diff = daysBetween(todayIso, section.iso);
          const pillBg =
            diff === 0
              ? THEME.colors.summary
              : diff === 1
              ? THEME.colors.yellowBright
              : THEME.colors.cardAlt;

          return (
            <View key={section.iso} style={{ marginBottom: 16 }}>
              <View style={styles.dayHeaderRow}>
                <View style={[styles.dayPill, { backgroundColor: pillBg }]}>
                  <Text style={styles.dayPillText}>
                    {formatDayHeader(section.iso, todayIso)}
                  </Text>
                </View>
                <Text style={styles.dayCountBadge}>{section.items.length}</Text>
              </View>

              <View style={{ gap: 10 }}>
                {section.items.map((item) => (
                  <BubbleCard
                    key={item.id}
                    color={THEME.colors.card}
                    depth={4}
                    radius={20}
                    contentStyle={{ paddingVertical: 12, paddingHorizontal: 14 }}
                  >
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => {
                        if (item.kind === 'alarm') onNavigateTab('alarms');
                        else if (item.kind === 'task') onNavigateTab('tasks');
                        else onNavigateTab('calendar', { date: item.dateIso });
                      }}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
                    >
                      {item.kind === 'task' && item.taskId ? (
                        <TouchableOpacity
                          onPress={() => onCompleteTask(item.taskId!)}
                          hitSlop={8}
                          style={[styles.agendaBadge, { backgroundColor: THEME.colors.tasksSoft }]}
                        >
                          <View style={styles.checkCircleInner} />
                        </TouchableOpacity>
                      ) : (
                        <View style={[styles.agendaBadge, { backgroundColor: item.badgeColor }]}>
                          <Text style={{ fontSize: 18 }}>{item.badgeEmoji}</Text>
                        </View>
                      )}

                      <View style={{ flex: 1 }}>
                        <Text style={styles.agendaTitle} numberOfLines={2}>
                          {item.title}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                          {item.subtitle && (
                            <Text style={styles.agendaSub} numberOfLines={1}>
                              {item.subtitle}
                            </Text>
                          )}
                          {item.isHeavy && (
                            <View style={styles.miniChip}>
                              <Text style={styles.miniChipText}>🔥 Pesado</Text>
                            </View>
                          )}
                          {item.isMath && (
                            <View style={[styles.miniChip, { backgroundColor: THEME.colors.purpleSoft }]}>
                              <Text style={styles.miniChipText}>🧮 Mates</Text>
                            </View>
                          )}
                        </View>
                      </View>

                      <View style={styles.timeTag}>
                        <Text style={styles.timeTagText}>{item.timeLabel}</Text>
                      </View>
                    </TouchableOpacity>
                  </BubbleCard>
                ))}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heroTitle: { fontFamily: THEME.fonts.display, fontSize: 22, color: THEME.colors.ink },
  heroSub: { fontFamily: THEME.fonts.bodyBold, fontSize: 12, color: THEME.colors.inkSoft, marginTop: 2 },
  statRow: { flexDirection: 'row', gap: 10 },
  statPill: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  statNum: { fontFamily: THEME.fonts.display, fontSize: 20, color: THEME.colors.ink },
  statLabel: { fontFamily: THEME.fonts.bodyBold, fontSize: 11, color: THEME.colors.inkSoft, marginTop: 1 },
  sectionMiniTitle: { fontFamily: THEME.fonts.heading, fontSize: 13, color: THEME.colors.ink },
  pinnedRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  miniCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.white,
  },
  pinnedText: { fontFamily: THEME.fonts.bodyBold, fontSize: 14, color: THEME.colors.ink },
  dayHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  dayPill: {
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  dayPillText: { fontFamily: THEME.fonts.heading, fontSize: 13, color: THEME.colors.ink },
  dayCountBadge: {
    fontFamily: THEME.fonts.bodyBold,
    fontSize: 12,
    color: THEME.colors.card,
    backgroundColor: THEME.colors.bgDeep,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
  },
  agendaBadge: {
    width: 42,
    height: 42,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleInner: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.white,
  },
  agendaTitle: { fontFamily: THEME.fonts.heading, fontSize: 15, color: THEME.colors.ink },
  agendaSub: { fontFamily: THEME.fonts.body, fontSize: 12, color: THEME.colors.inkSoft },
  timeTag: {
    backgroundColor: THEME.colors.cardAlt,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  timeTagText: { fontFamily: THEME.fonts.bodyBold, fontSize: 11, color: THEME.colors.ink },
  miniChip: {
    backgroundColor: THEME.colors.summarySoft,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  miniChipText: { fontFamily: THEME.fonts.bodyBold, fontSize: 10, color: THEME.colors.ink },
  emptyTitle: { fontFamily: THEME.fonts.display, fontSize: 18, color: THEME.colors.ink, marginBottom: 4 },
  emptySub: { fontFamily: THEME.fonts.body, fontSize: 13.5, color: THEME.colors.inkSoft, textAlign: 'center', lineHeight: 19 },
});
