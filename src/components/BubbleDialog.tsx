import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { THEME } from '../theme';
import { SquishyButton } from './SquishyButton';

interface BubbleDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

export function BubbleDialog({
  visible,
  title,
  message,
  confirmLabel = 'Aceptar',
  cancelLabel,
  destructive = false,
  onConfirm,
  onCancel,
}: BubbleDialogProps) {
  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel || onConfirm}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.btnRow}>
            {cancelLabel && onCancel && (
              <SquishyButton
                color={THEME.colors.cardAlt}
                depth={3}
                onPress={onCancel}
                style={{ flex: 1 }}
                contentStyle={styles.btnContent}
              >
                <Text style={styles.btnText}>{cancelLabel}</Text>
              </SquishyButton>
            )}
            <SquishyButton
              color={destructive ? THEME.colors.danger : THEME.colors.yellowBright}
              depth={3}
              onPress={onConfirm}
              style={{ flex: 1 }}
              contentStyle={styles.btnContent}
            >
              <Text style={[styles.btnText, destructive && { color: THEME.colors.white }]}>
                {confirmLabel}
              </Text>
            </SquishyButton>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(43, 30, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: THEME.colors.modal,
    borderRadius: 28,
    borderWidth: 3,
    borderBottomWidth: 7,
    borderColor: THEME.colors.ink,
    padding: 20,
    alignItems: 'center',
  },
  title: {
    fontFamily: THEME.fonts.display,
    fontSize: 20,
    color: THEME.colors.ink,
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    fontFamily: THEME.fonts.body,
    fontSize: 14,
    color: THEME.colors.inkSoft,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  btnContent: {
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnText: {
    fontFamily: THEME.fonts.heading,
    fontSize: 14,
    color: THEME.colors.ink,
  },
});
