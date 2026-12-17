import React from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';

import { COLORS, RADIUS, SPACING } from '@/constants/dashboardTheme';

/**
 * Confirmation dialog before permanently deleting a task from Firestore.
 */
export default function ConfirmDeleteModal({
  visible,
  taskTitle = '',
  deleting = false,
  onCancel,
  onConfirm,
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={deleting ? undefined : onCancel} />
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <AlertTriangle size={24} color={COLORS.expense} strokeWidth={2.2} />
          </View>
          <Text style={styles.title}>Delete Task?</Text>
          <Text style={styles.message}>
            Are you sure you want to permanently delete{' '}
            <Text style={styles.highlight}>&quot;{taskTitle}&quot;</Text>? This action cannot be
            undone.
          </Text>

          <View style={styles.btnRow}>
            <Pressable onPress={onCancel} disabled={deleting} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={deleting}
              style={[styles.deleteBtn, deleting && styles.disabled]}>
              {deleting ? (
                <ActivityIndicator color={COLORS.textOnPrimary} />
              ) : (
                <Text style={styles.deleteText}>Delete</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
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
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: SPACING.md,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.expenseBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  message: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  highlight: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  btnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    width: '100%',
    marginTop: SPACING.xs,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  deleteBtn: {
    flex: 1,
    backgroundColor: COLORS.expense,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  deleteText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  disabled: {
    opacity: 0.65,
  },
});
