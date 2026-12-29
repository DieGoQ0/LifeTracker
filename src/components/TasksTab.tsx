import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { THEME } from '../theme';
import { ChecklistItem, TaskItem } from '../types';
import { daysBetween, formatShortDate, makeId, toISODate } from '../utils/dateUtils';
import { BubbleCard } from './BubbleCard';
import { BubbleDialog } from './BubbleDialog';
import { DateWheelModal } from './DateWheelModal';
import { SquishyButton } from './SquishyButton';

interface TasksTabProps {
  tasks: TaskItem[];
  onAddTask: (task: TaskItem) => void;
  onUpdateTask: (task: TaskItem) => void;
  onDeleteTask: (taskId: string) => void;
  onCompleteTask: (taskId: string) => void;
}

export function TasksTab({
  tasks,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onCompleteTask,
}: TasksTabProps) {
  const todayIso = toISODate(new Date());

  const [quickText, setQuickText] = useState('');
  const [quickPinned, setQuickPinned] = useState(false);
  const [quickDueDate, setQuickDueDate] = useState<string | null>(null);
  const [quickIsList, setQuickIsList] = useState(false);
  const [quickListDraft, setQuickListDraft] = useState<ChecklistItem[]>([]);

  const [dateWheelTarget, setDateWheelTarget] = useState<
    | { kind: 'quick' }
    | { kind: 'edit' }
    | { kind: 'task'; taskId: string }
    | null
  >(null);

  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [editText, setEditText] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editDueDate, setEditDueDate] = useState<string | null>(null);
  const [editPinned, setEditPinned] = useState(false);
  const [editChecklist, setEditChecklist] = useState<ChecklistItem[]>([]);
  const [newSubtaskText, setNewSubtaskText] = useState('');

  const [confirmDelete, setConfirmDelete] = useState<TaskItem | null>(null);

  const { pinnedTasks, unpinnedTasks } = useMemo(() => {
    return {
      pinnedTasks: tasks.filter((t) => t.pinned),
      unpinnedTasks: tasks.filter((t) => !t.pinned),
    };
  }, [tasks]);

  const handleQuickAddSubItem = () => {
    const clean = quickText.trim();
    if (!clean) return;
    setQuickListDraft((prev) => [...prev, { id: makeId('chk'), text: clean, done: false }]);
    setQuickText('');
  };

  const handleQuickSend = () => {
    const clean = quickText.trim();

    if (quickIsList) {
      if (quickListDraft.length === 0) {
        if (!clean) return;
        onAddTask({
          id: makeId('task'),
          text: 'Lista de tareas',
          pinned: quickPinned,
          dueDate: quickPinned ? null : quickDueDate,
          checklist: [{ id: makeId('chk'), text: clean, done: false }],
          createdAt: new Date().toISOString(),
        });
      } else {
        onAddTask({
          id: makeId('task'),
          text: clean || 'Lista de tareas',
          pinned: quickPinned,
          dueDate: quickPinned ? null : quickDueDate,
          checklist: quickListDraft,
          createdAt: new Date().toISOString(),
        });
      }
      setQuickText('');
      setQuickListDraft([]);
      setQuickIsList(false);
      setQuickPinned(false);
      setQuickDueDate(null);
      return;
    }

    if (!clean) return;
    onAddTask({
      id: makeId('task'),
      text: clean,
      pinned: quickPinned,
      dueDate: quickPinned ? null : quickDueDate,
      createdAt: new Date().toISOString(),
    });
    setQuickText('');
    setQuickPinned(false);
    setQuickDueDate(null);
  };

  const handleToggleChecklistItem = (task: TaskItem, itemId: string) => {
    if (!task.checklist) return;
    const nextList = task.checklist.map((ci) =>
      ci.id === itemId ? { ...ci, done: !ci.done } : ci
    );
    if (nextList.length > 0 && nextList.every((ci) => ci.done)) {
      onCompleteTask(task.id);
      return;
    }
    onUpdateTask({ ...task, checklist: nextList });
  };

  const openEditModal = (t: TaskItem) => {
    setEditingTask(t);
    setEditText(t.text);
    setEditNote(t.note || '');
    setEditDueDate(t.dueDate || null);
    setEditPinned(t.pinned);
    setEditChecklist(t.checklist ? t.checklist.map((c) => ({ ...c })) : []);
    setNewSubtaskText('');
  };

  const handleAddEditSubtask = () => {
    const clean = newSubtaskText.trim();
    if (!clean) return;
    setEditChecklist((prev) => [...prev, { id: makeId('chk'), text: clean, done: false }]);
    setNewSubtaskText('');
  };

  const handleSaveEdit = () => {
    if (!editingTask) return;
    const clean = editText.trim();
    if (!clean) return;
    const hasChecklist = editChecklist.length > 0;
    if (hasChecklist && editChecklist.every((c) => c.done)) {
      onCompleteTask(editingTask.id);
      setEditingTask(null);
      return;
    }
    onUpdateTask({
      ...editingTask,
      text: clean,
      note: editNote.trim() || undefined,
      dueDate: editPinned ? null : editDueDate,
      pinned: editPinned,
      checklist: hasChecklist ? editChecklist : undefined,
    });
    setEditingTask(null);
  };

  const dateWheelCurrentValue = (() => {
    if (!dateWheelTarget) return null;
    if (dateWheelTarget.kind === 'quick') return quickDueDate;
    if (dateWheelTarget.kind === 'edit') return editDueDate;
    const found = tasks.find((t) => t.id === dateWheelTarget.taskId);
    return found?.dueDate || null;
  })();

  const handleDateWheelConfirm = (isoDate: string) => {
    if (!dateWheelTarget) return;
    if (dateWheelTarget.kind === 'quick') {
      if (isoDate <= todayIso) {
        setQuickPinned(true);
        setQuickDueDate(null);
      } else {
        setQuickPinned(false);
        setQuickDueDate(isoDate);
      }
      return;
    }
    if (dateWheelTarget.kind === 'edit') {
      if (isoDate <= todayIso) {
        setEditPinned(true);
        setEditDueDate(null);
      } else {
        setEditPinned(false);
        setEditDueDate(isoDate);
      }
      return;
    }
    const found = tasks.find((t) => t.id === dateWheelTarget.taskId);
    if (!found) return;
    if (isoDate <= todayIso) {
      onUpdateTask({ ...found, pinned: true, dueDate: null });
    } else {
      onUpdateTask({ ...found, pinned: false, dueDate: isoDate });
    }
  };

  const handleDateWheelClear = () => {
    if (!dateWheelTarget) return;
    if (dateWheelTarget.kind === 'quick') {
      setQuickDueDate(null);
      return;
    }
    if (dateWheelTarget.kind === 'edit') {
      setEditDueDate(null);
      return;
    }
    const found = tasks.find((t) => t.id === dateWheelTarget.taskId);
    if (found) onUpdateTask({ ...found, dueDate: null });
  };

  const renderTaskCard = (task: TaskItem) => {
    const isList = !!(task.checklist && task.checklist.length > 0);
    const doneCount = isList ? task.checklist!.filter((c) => c.done).length : 0;
    const totalCount = isList ? task.checklist!.length : 0;
    const diff = task.dueDate ? daysBetween(todayIso, task.dueDate) : null;

    return (
      <BubbleCard
        key={task.id}
        color={task.pinned ? THEME.colors.yellowSoft : THEME.colors.card}
        depth={4}
        radius={20}
        style={{ marginBottom: 10 }}
        contentStyle={{ paddingVertical: 11, paddingHorizontal: 12 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <TouchableOpacity
            onPress={() => onCompleteTask(task.id)}
            hitSlop={8}
            style={styles.checkBtn}
          >
            <View style={styles.checkInner} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => openEditModal(task)}
            style={{ flex: 1 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={styles.taskText}>{task.text}</Text>
              {isList && (
                <View style={styles.progressPill}>
                  <Text style={styles.progressPillText}>
                    {doneCount}/{totalCount}
                  </Text>
                </View>
              )}
            </View>
            {!!task.note && (
              <Text style={styles.taskNote} numberOfLines={2}>
                {task.note}
              </Text>
            )}
          </TouchableOpacity>

          {!task.pinned && (
            <TouchableOpacity
              onPress={() => setDateWheelTarget({ kind: 'task', taskId: task.id })}
              hitSlop={6}
              style={[
                styles.datePillBtn,
                task.dueDate && { backgroundColor: THEME.colors.calendarSoft },
              ]}
            >
              <Ionicons name="calendar-outline" size={14} color={THEME.colors.ink} />
              {task.dueDate && (
                <Text style={styles.datePillBtnText}>
                  {diff === 1 ? 'Mañ.' : formatShortDate(task.dueDate)}
                </Text>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() =>
              onUpdateTask({
                ...task,
                pinned: !task.pinned,
                dueDate: !task.pinned ? null : task.dueDate,
              })
            }
            hitSlop={8}
            style={[
              styles.pinBtn,
              task.pinned && { backgroundColor: THEME.colors.summary },
            ]}
          >
            <Ionicons
              name={task.pinned ? 'pin' : 'pin-outline'}
              size={16}
              color={THEME.colors.ink}
            />
          </TouchableOpacity>
        </View>

        {isList && (
          <View style={styles.checklistWrap}>
            {task.checklist!.map((ci) => (
              <TouchableOpacity
                key={ci.id}
                onPress={() => handleToggleChecklistItem(task, ci.id)}
                activeOpacity={0.7}
                style={styles.checklistRow}
              >
                <View
                  style={[
                    styles.subCheck,
                    ci.done && { backgroundColor: THEME.colors.tasks },
                  ]}
                >
                  {ci.done && <Ionicons name="checkmark" size={13} color={THEME.colors.ink} />}
                </View>
                <Text
                  style={[
                    styles.checklistText,
                    ci.done && {
                      textDecorationLine: 'line-through',
                      color: THEME.colors.inkMuted,
                    },
                  ]}
                >
                  {ci.text}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </BubbleCard>
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 195 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {pinnedTasks.length > 0 && (
          <View style={{ marginBottom: 10 }}>
            <Text style={styles.groupTitle}>📌 FIJADAS ({pinnedTasks.length})</Text>
            {pinnedTasks.map(renderTaskCard)}
          </View>
        )}

        {unpinnedTasks.length > 0 && (
          <View>
            <Text style={styles.groupTitle}>📝 NO FIJADAS ({unpinnedTasks.length})</Text>
            {unpinnedTasks.map(renderTaskCard)}
          </View>
        )}

        {pinnedTasks.length === 0 && unpinnedTasks.length === 0 && (
          <BubbleCard color={THEME.colors.card} contentStyle={{ alignItems: 'center', paddingVertical: 30 }}>
            <Text style={styles.emptyTitle}>Sin tareas</Text>
            <Text style={styles.emptySub}>No hay tareas pendientes.</Text>
          </BubbleCard>
        )}
      </ScrollView>

      {/* Barra fija estilo WhatsApp */}
      <View style={styles.quickBarWrap}>
        {quickIsList && (
          <View style={styles.draftListCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={styles.draftListTitle}>
                ☑️ Nueva lista ({quickListDraft.length})
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setQuickIsList(false);
                  setQuickListDraft([]);
                }}
              >
                <Text style={styles.draftCancelText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
            {quickListDraft.length > 0 && (
              <View style={{ gap: 4, marginBottom: 6 }}>
                {quickListDraft.map((ci) => (
                  <View key={ci.id} style={styles.draftItemRow}>
                    <Text style={styles.draftItemText} numberOfLines={1}>
                      • {ci.text}
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        setQuickListDraft((prev) => prev.filter((x) => x.id !== ci.id))
                      }
                    >
                      <Ionicons name="close-circle" size={16} color={THEME.colors.danger} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity onPress={handleQuickAddSubItem} style={styles.addItemPill}>
                <Ionicons name="add" size={15} color={THEME.colors.ink} />
                <Text style={styles.extraChipText}>Añadir elemento</Text>
              </TouchableOpacity>
              <Text style={styles.draftHint} numberOfLines={1}>
                Título + ↑ para guardar
              </Text>
            </View>
          </View>
        )}

        <View style={styles.quickMiniRow}>
          <TouchableOpacity
            onPress={() => {
              const next = !quickPinned;
              setQuickPinned(next);
              if (next) setQuickDueDate(null);
            }}
            style={[
              styles.extraChip,
              quickPinned && { backgroundColor: THEME.colors.yellowBright },
            ]}
          >
            <Text style={styles.extraChipText}>📌 {quickPinned ? 'Fijada' : 'Fijar'}</Text>
          </TouchableOpacity>

          {!quickPinned && (
            <TouchableOpacity
              onPress={() => setDateWheelTarget({ kind: 'quick' })}
              style={[
                styles.extraChip,
                quickDueDate && { backgroundColor: THEME.colors.calendarSoft },
              ]}
            >
              <Text style={styles.extraChipText}>
                📅 {quickDueDate ? `Fijar ${formatShortDate(quickDueDate)}` : 'Fijar el día...'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => setQuickIsList((v) => !v)}
            style={[
              styles.extraChip,
              quickIsList && { backgroundColor: THEME.colors.tasks },
            ]}
          >
            <Text style={styles.extraChipText}>☑️ Lista</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.quickBar}>
          <TextInput
            style={styles.quickInput}
            placeholder={
              quickIsList
                ? quickListDraft.length === 0
                  ? 'Escribe un elemento...'
                  : 'Título de la lista...'
                : 'Añadir tarea...'
            }
            placeholderTextColor={THEME.colors.inkMuted}
            value={quickText}
            onChangeText={setQuickText}
            returnKeyType="send"
            onSubmitEditing={handleQuickSend}
          />

          <SquishyButton
            color={THEME.colors.tasks}
            radius={999}
            depth={3}
            onPress={handleQuickSend}
            contentStyle={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="arrow-up" size={22} color={THEME.colors.ink} />
          </SquishyButton>
        </View>
      </View>

      {/* Modal edición */}
      <Modal visible={!!editingTask} transparent animationType="slide" onRequestClose={() => setEditingTask(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Editar tarea</Text>
              <TouchableOpacity onPress={() => setEditingTask(null)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color={THEME.colors.ink} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 14 }}>
              <Text style={styles.formLabel}>Título</Text>
              <TextInput
                style={styles.input}
                value={editText}
                onChangeText={setEditText}
                placeholder="Título de la tarea"
                placeholderTextColor={THEME.colors.inkMuted}
              />

              <Text style={styles.formLabel}>Nota (opcional)</Text>
              <TextInput
                style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]}
                value={editNote}
                onChangeText={setEditNote}
                placeholder="Detalles..."
                placeholderTextColor={THEME.colors.inkMuted}
                multiline
              />

              <Text style={styles.formLabel}>☑️ Elementos de lista (opcional)</Text>
              {editChecklist.map((ci) => (
                <View key={ci.id} style={styles.editSubRow}>
                  <TouchableOpacity
                    onPress={() =>
                      setEditChecklist((prev) =>
                        prev.map((x) => (x.id === ci.id ? { ...x, done: !x.done } : x))
                      )
                    }
                    style={[
                      styles.subCheck,
                      ci.done && { backgroundColor: THEME.colors.tasks },
                    ]}
                  >
                    {ci.done && <Ionicons name="checkmark" size={13} color={THEME.colors.ink} />}
                  </TouchableOpacity>
                  <Text
                    style={[
                      styles.checklistText,
                      { flex: 1 },
                      ci.done && { textDecorationLine: 'line-through', color: THEME.colors.inkMuted },
                    ]}
                  >
                    {ci.text}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      setEditChecklist((prev) => prev.filter((x) => x.id !== ci.id))
                    }
                  >
                    <Ionicons name="trash-outline" size={16} color={THEME.colors.danger} />
                  </TouchableOpacity>
                </View>
              ))}
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12, marginTop: 4 }}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0, paddingVertical: 8 }]}
                  value={newSubtaskText}
                  onChangeText={setNewSubtaskText}
                  placeholder="Añadir elemento..."
                  placeholderTextColor={THEME.colors.inkMuted}
                  onSubmitEditing={handleAddEditSubtask}
                />
                <SquishyButton
                  color={THEME.colors.tasks}
                  depth={3}
                  onPress={handleAddEditSubtask}
                  contentStyle={{ paddingHorizontal: 14, paddingVertical: 10 }}
                >
                  <Ionicons name="add" size={20} color={THEME.colors.ink} />
                </SquishyButton>
              </View>

              <TouchableOpacity
                onPress={() => {
                  const next = !editPinned;
                  setEditPinned(next);
                  if (next) setEditDueDate(null);
                }}
                style={[
                  styles.pinToggleRow,
                  editPinned && { backgroundColor: THEME.colors.yellowBright },
                ]}
              >
                <Ionicons name={editPinned ? 'pin' : 'pin-outline'} size={18} color={THEME.colors.ink} />
                <Text style={styles.extraChipText}>
                  {editPinned ? 'Fijada' : 'Fijar arriba ahora'}
                </Text>
              </TouchableOpacity>

              {!editPinned && (
                <TouchableOpacity
                  onPress={() => setDateWheelTarget({ kind: 'edit' })}
                  style={[
                    styles.pinToggleRow,
                    { marginTop: 8 },
                    editDueDate && { backgroundColor: THEME.colors.calendarSoft },
                  ]}
                >
                  <Ionicons name="calendar-outline" size={18} color={THEME.colors.ink} />
                  <Text style={styles.extraChipText}>
                    {editDueDate
                      ? `Se fijará el día: ${formatShortDate(editDueDate)}`
                      : 'Elegir día para fijarse automáticamente...'}
                  </Text>
                </TouchableOpacity>
              )}

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <SquishyButton
                  color={THEME.colors.danger}
                  onPress={() => editingTask && setConfirmDelete(editingTask)}
                  style={{ width: 56 }}
                  contentStyle={{ paddingVertical: 14, alignItems: 'center' }}
                >
                  <Ionicons name="trash-outline" size={20} color={THEME.colors.white} />
                </SquishyButton>
                <SquishyButton
                  color={THEME.colors.tasks}
                  onPress={handleSaveEdit}
                  style={{ flex: 1 }}
                  contentStyle={{ paddingVertical: 14, alignItems: 'center' }}
                >
                  <Text style={styles.saveText}>GUARDAR</Text>
                </SquishyButton>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <DateWheelModal
        visible={!!dateWheelTarget}
        title="📅 Día en que pasa a Fijadas"
        value={dateWheelCurrentValue}
        onConfirm={handleDateWheelConfirm}
        onClear={dateWheelCurrentValue ? handleDateWheelClear : undefined}
        onClose={() => setDateWheelTarget(null)}
      />

      <BubbleDialog
        visible={!!confirmDelete}
        title="Eliminar tarea"
        message={confirmDelete ? `¿Eliminar "${confirmDelete.text}"?` : ''}
        cancelLabel="Cancelar"
        confirmLabel="Eliminar"
        destructive
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) {
            onDeleteTask(confirmDelete.id);
            setConfirmDelete(null);
            setEditingTask(null);
          }
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  groupTitle: {
    fontFamily: THEME.fonts.display,
    fontSize: 13.5,
    color: THEME.colors.card,
    marginBottom: 8,
    marginTop: 4,
    marginLeft: 2,
  },
  checkBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.tasksSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkInner: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: THEME.colors.white,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
  },
  taskText: { fontFamily: THEME.fonts.heading, fontSize: 15, color: THEME.colors.ink, lineHeight: 20 },
  taskNote: { fontFamily: THEME.fonts.body, fontSize: 12.5, color: THEME.colors.inkSoft, marginTop: 2 },
  progressPill: {
    backgroundColor: THEME.colors.tasksSoft,
    borderRadius: 999,
    borderWidth: 1.8,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  progressPillText: { fontFamily: THEME.fonts.bodyBold, fontSize: 10.5, color: THEME.colors.ink },
  datePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.colors.cardAlt,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 12,
    paddingHorizontal: 7,
    paddingVertical: 6,
  },
  datePillBtnText: { fontFamily: THEME.fonts.bodyBold, fontSize: 10.5, color: THEME.colors.ink },
  pinBtn: {
    width: 32,
    height: 32,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checklistWrap: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 2,
    borderTopColor: 'rgba(43,30,0,0.1)',
    gap: 6,
    paddingLeft: 6,
  },
  checklistRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  subCheck: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checklistText: { fontFamily: THEME.fonts.bodyBold, fontSize: 13.5, color: THEME.colors.ink },
  emptyTitle: { fontFamily: THEME.fonts.display, fontSize: 18, color: THEME.colors.ink },
  emptySub: { fontFamily: THEME.fonts.body, fontSize: 13.5, color: THEME.colors.inkSoft, textAlign: 'center', marginTop: 4 },
  quickBarWrap: { position: 'absolute', left: 14, right: 14, bottom: 92, gap: 6 },
  draftListCard: {
    backgroundColor: THEME.colors.card,
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    padding: 10,
  },
  draftListTitle: { fontFamily: THEME.fonts.heading, fontSize: 12.5, color: THEME.colors.ink },
  draftCancelText: { fontFamily: THEME.fonts.bodyBold, fontSize: 11.5, color: THEME.colors.danger },
  draftItemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  draftItemText: { fontFamily: THEME.fonts.bodyBold, fontSize: 12.5, color: THEME.colors.ink, flex: 1 },
  addItemPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: THEME.colors.yellowBright,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  draftHint: { fontFamily: THEME.fonts.body, fontSize: 10.5, color: THEME.colors.inkSoft, flex: 1 },
  quickMiniRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  extraChip: {
    backgroundColor: THEME.colors.card,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  extraChipText: { fontFamily: THEME.fonts.bodyBold, fontSize: 11.5, color: THEME.colors.ink },
  quickBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.card,
    borderRadius: 999,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  quickInput: {
    flex: 1,
    backgroundColor: THEME.colors.white,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontFamily: THEME.fonts.bodyBold,
    fontSize: 14,
    color: THEME.colors.ink,
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(43,30,0,0.72)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: THEME.colors.modal,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 3,
    borderColor: THEME.colors.ink,
    padding: 18,
    maxHeight: '88%',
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
  formLabel: { fontFamily: THEME.fonts.heading, fontSize: 13, color: THEME.colors.ink, marginBottom: 6, marginLeft: 4 },
  input: {
    backgroundColor: THEME.colors.white,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: THEME.fonts.bodyBold,
    fontSize: 14.5,
    color: THEME.colors.ink,
    marginBottom: 12,
  },
  editSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 6,
  },
  pinToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.white,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  saveText: { fontFamily: THEME.fonts.display, fontSize: 16, color: THEME.colors.ink },
});
