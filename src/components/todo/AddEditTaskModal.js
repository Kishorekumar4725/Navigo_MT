import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';

import { COLORS, RADIUS, SPACING } from '@/constants/dashboardTheme';
import { addUserTask, deleteUserTask, updateUserTask } from '@/services/firestoreService';

const DUE_DATE_OPTIONS = ['Today', 'Tomorrow', 'This Week'];
const DUE_TIME_OPTIONS = ['9:00 AM', '2:00 PM', '6:00 PM'];
const PRIORITIES = ['High', 'Medium', 'Low'];

/**
 * Reusable modal for adding, editing, or reopening tasks in Firestore.
 */
export default function AddEditTaskModal({
  visible,
  mode = 'add', // 'add' | 'edit' | 'reopen'
  initialTask = null,
  uid,
  onClose,
  onSuccess,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('Today');
  const [customDueDate, setCustomDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [customDueTime, setCustomDueTime] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (!visible) return;

    setErrorMsg('');
    setSaving(false);
    isSubmittingRef.current = false;

    if (initialTask && (mode === 'edit' || mode === 'reopen')) {
      setTitle(initialTask.title || '');
      setDescription(initialTask.description || '');
      setPriority(initialTask.priority || 'Medium');

      if (mode === 'reopen') {
        setDueDate('Tomorrow');
        setCustomDueDate('');
        setDueTime('');
        setCustomDueTime('');
      } else {
        const existingDate = initialTask.dueDate || '';
        if (DUE_DATE_OPTIONS.includes(existingDate)) {
          setDueDate(existingDate);
          setCustomDueDate('');
        } else {
          setDueDate('');
          setCustomDueDate(existingDate);
        }

        const existingTime = initialTask.dueTime || '';
        if (DUE_TIME_OPTIONS.includes(existingTime)) {
          setDueTime(existingTime);
          setCustomDueTime('');
        } else {
          setDueTime('');
          setCustomDueTime(existingTime);
        }
      }
    } else {
      setTitle('');
      setDescription('');
      setDueDate('Today');
      setCustomDueDate('');
      setDueTime('');
      setCustomDueTime('');
      setPriority('Medium');
    }
  }, [visible, mode, initialTask]);

  const handleSave = async () => {
    if (isSubmittingRef.current) return;
    setErrorMsg('');

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Please enter a task title.');
      return;
    }

    const resolvedDueDate = customDueDate.trim() || dueDate;
    const resolvedDueTime = customDueTime.trim() || dueTime;

    if (!resolvedDueDate && !resolvedDueTime) {
      setErrorMsg('Please enter a due date or due time.');
      return;
    }

    if (!uid) {
      setErrorMsg('You must be signed in to save tasks.');
      return;
    }

    isSubmittingRef.current = true;
    setSaving(true);

    try {
      if (mode === 'add') {
        const savedId = await addUserTask(uid, {
          title: trimmedTitle,
          description: description.trim(),
          dueDate: resolvedDueDate,
          dueTime: resolvedDueTime,
          priority,
        });
        onSuccess?.(`Added "${trimmedTitle}"`, () => deleteUserTask(uid, savedId));
      } else if (initialTask?.id) {
        const prevSnapshot = {
          title: initialTask.title || '',
          description: initialTask.description || '',
          dueDate: initialTask.dueDate || '',
          dueTime: initialTask.dueTime || '',
          priority: initialTask.priority || 'Medium',
          isCompleted: Boolean(initialTask.isCompleted),
          status: initialTask.status || 'pending',
          completedAt: initialTask.completedAt || null,
        };
        await updateUserTask(uid, initialTask.id, {
          title: trimmedTitle,
          description: description.trim(),
          dueDate: resolvedDueDate,
          dueTime: resolvedDueTime,
          priority,
          isCompleted: mode === 'reopen' ? false : Boolean(initialTask.isCompleted),
          status: mode === 'reopen' ? 'pending' : initialTask.status || 'pending',
          completedAt: mode === 'reopen' ? null : initialTask.completedAt || null,
        });
        onSuccess?.(
          mode === 'reopen' ? `Reopened "${trimmedTitle}"` : `Updated "${trimmedTitle}"`,
          () => updateUserTask(uid, initialTask.id, prevSnapshot)
        );
      }
      onClose();
    } catch (error) {
      setErrorMsg(error?.message || 'Could not save task. Please try again.');
    } finally {
      setSaving(false);
      isSubmittingRef.current = false;
    }
  };

  const modalTitle =
    mode === 'reopen' ? 'Reopen Expired Task' : mode === 'edit' ? 'Edit Task' : 'Add New Task';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={saving ? undefined : onClose} />

        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{modalTitle}</Text>
            <Pressable
              onPress={onClose}
              disabled={saving}
              style={styles.closeBtn}
              accessibilityLabel="Close">
              <X size={18} color={COLORS.textSecondary} strokeWidth={2.2} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.formBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Task Title *</Text>
              <TextInput
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="e.g. Pay electricity bill"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Description (Optional)</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Add notes or checklist details"
                placeholderTextColor={COLORS.textMuted}
                multiline
                numberOfLines={2}
                style={[styles.input, styles.textArea]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Due Date (optional if time set)</Text>
              <View style={styles.chipRow}>
                {DUE_DATE_OPTIONS.map((option) => {
                  const active = dueDate === option && !customDueDate.trim();
                  return (
                    <Pressable
                      key={option}
                      onPress={() => {
                        setDueDate((prev) =>
                          prev === option && !customDueDate.trim() ? '' : option
                        );
                        setCustomDueDate('');
                        if (errorMsg) setErrorMsg('');
                      }}
                      style={[styles.chip, active && styles.chipActive]}>
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {option}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                value={customDueDate}
                onChangeText={(text) => {
                  setCustomDueDate(text);
                  if (text.trim()) setDueDate('');
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Or enter date (e.g. 15 Dec 2026)"
                placeholderTextColor={COLORS.textMuted}
                style={[styles.input, styles.compactInput]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Due Time (optional if date set)</Text>
              <View style={styles.chipRow}>
                {DUE_TIME_OPTIONS.map((option) => {
                  const active = dueTime === option && !customDueTime.trim();
                  return (
                    <Pressable
                      key={option}
                      onPress={() => {
                        setDueTime((prev) =>
                          prev === option && !customDueTime.trim() ? '' : option
                        );
                        setCustomDueTime('');
                        if (errorMsg) setErrorMsg('');
                      }}
                      style={[styles.chip, active && styles.chipActive]}>
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {option}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                value={customDueTime}
                onChangeText={(text) => {
                  setCustomDueTime(text);
                  if (text.trim()) setDueTime('');
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Or enter time (e.g. 4:30 PM)"
                placeholderTextColor={COLORS.textMuted}
                style={[styles.input, styles.compactInput]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Priority</Text>
              <View style={styles.chipRow}>
                {PRIORITIES.map((item) => {
                  const active = priority === item;
                  return (
                    <Pressable
                      key={item}
                      onPress={() => setPriority(item)}
                      style={[styles.chip, active && styles.chipActive]}>
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{item}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {!!errorMsg && <Text style={styles.errorBanner}>{errorMsg}</Text>}

            <View style={styles.btnRow}>
              <Pressable onPress={onClose} disabled={saving} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleSave}
                disabled={saving}
                style={[styles.primaryBtn, styles.flexBtn, saving && styles.disabledBtn]}>
                {saving ? (
                  <ActivityIndicator color={COLORS.textOnPrimary} />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {mode === 'reopen'
                      ? 'Reopen & Save'
                      : mode === 'edit'
                        ? 'Update Task'
                        : 'Save Task'}
                  </Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '92%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  formBody: {
    gap: SPACING.md,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  textArea: {
    minHeight: 62,
    textAlignVertical: 'top',
  },
  compactInput: {
    paddingVertical: 9,
    fontSize: 13,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  errorBanner: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.expense,
    backgroundColor: COLORS.expenseBg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
  btnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  flexBtn: {
    flex: 1,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  disabledBtn: {
    opacity: 0.65,
  },
});
