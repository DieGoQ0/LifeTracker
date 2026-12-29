import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { requestNotificationPermissions, sendTestNotification } from '../notifications';
import { THEME } from '../theme';
import { AppSettings } from '../types';
import { BubbleCard } from './BubbleCard';
import { BubbleDialog } from './BubbleDialog';
import { BubbleSwitch } from './BubbleSwitch';
import { SquishyButton } from './SquishyButton';

interface SettingsModalProps {
  visible: boolean;
  settings: AppSettings;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

export function SettingsModal({
  visible,
  settings,
  onClose,
  onUpdateSettings,
}: SettingsModalProps) {
  const [isCheckingOTA, setIsCheckingOTA] = useState(false);
  const [otaDownloaded, setOtaDownloaded] = useState(false);
  const [changelogVisible, setChangelogVisible] = useState(false);
  const [testingNotif, setTestingNotif] = useState(false);
  const [dialog, setDialog] = useState<{ title: string; message: string } | null>(null);

  const checkOTAUpdates = async () => {
    if (__DEV__) {
      setDialog({
        title: 'Modo Expo Go / Desarrollo',
        message: 'Las actualizaciones OTA se comprueban automáticamente en la APK instalada.',
      });
      return;
    }
    try {
      setIsCheckingOTA(true);
      const update = await Updates.checkForUpdateAsync();
      if (update.isAvailable) {
        await Updates.fetchUpdateAsync();
        setOtaDownloaded(true);
        setDialog({
          title: 'Actualización lista',
          message: 'Se ha descargado una nueva versión. Pulsa reiniciar para aplicarla.',
        });
      } else {
        setDialog({
          title: 'Sin novedades',
          message: 'Ya está instalada la última versión disponible.',
        });
      }
    } catch {
      setDialog({
        title: 'Comprobación',
        message: 'No hay nuevas actualizaciones disponibles ahora mismo.',
      });
    } finally {
      setIsCheckingOTA(false);
    }
  };

  const handleTestNotification = async () => {
    setTestingNotif(true);
    const ok = await sendTestNotification();
    setTestingNotif(false);
    setDialog(
      ok
        ? { title: 'Aviso enviado', message: 'En 2 segundos debería llegar la notificación de prueba.' }
        : { title: 'Permiso necesario', message: 'Activa las notificaciones en los ajustes del móvil.' }
    );
  };

  const handleAskPerm = async () => {
    const ok = await requestNotificationPermissions();
    setDialog(
      ok
        ? { title: 'Permisos activos', message: 'Las alarmas y avisos del calendario están habilitados.' }
        : { title: 'Permiso denegado', message: 'Puedes activarlo más tarde desde los ajustes del sistema.' }
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>⚙️ Opciones</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={THEME.colors.ink} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>
            <Text style={styles.groupLabel}>⏰ ALARMAS</Text>
            <BubbleCard color={THEME.colors.alarmsSoft} depth={4} contentStyle={{ padding: 14 }} style={{ marginBottom: 12 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.rowTitle}>Botón apagar grupo completo</Text>
                  <Text style={styles.rowSub}>
                    Desactivado por defecto. Incluso activado, el modo despertar pesado lo bloquea.
                  </Text>
                </View>
                <BubbleSwitch
                  value={settings.allowGroupMasterOff}
                  onValueChange={(v) => onUpdateSettings({ allowGroupMasterOff: v })}
                  activeColor={THEME.colors.alarms}
                  size="sm"
                />
              </View>
            </BubbleCard>

            <Text style={styles.groupLabel}>🔔 NOTIFICACIONES</Text>
            <BubbleCard color={THEME.colors.calendarSoft} depth={4} contentStyle={{ padding: 14, gap: 10 }} style={{ marginBottom: 12 }}>
              <Text style={styles.rowSub}>
                En Expo Go las alertas usan notificaciones locales y la pantalla interna de alarma.
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <SquishyButton
                  color={THEME.colors.white}
                  onPress={handleAskPerm}
                  style={{ flex: 1 }}
                  contentStyle={{ paddingVertical: 10, alignItems: 'center' }}
                >
                  <Text style={styles.smallBtnText}>Permisos</Text>
                </SquishyButton>
                <SquishyButton
                  color={THEME.colors.calendar}
                  onPress={handleTestNotification}
                  disabled={testingNotif}
                  style={{ flex: 1.2 }}
                  contentStyle={{ paddingVertical: 10, alignItems: 'center' }}
                >
                  {testingNotif ? (
                    <ActivityIndicator size="small" color={THEME.colors.ink} />
                  ) : (
                    <Text style={styles.smallBtnText}>Probar aviso (2s)</Text>
                  )}
                </SquishyButton>
              </View>
            </BubbleCard>

            <Text style={styles.groupLabel}>ℹ️ INFORMACIÓN Y ACTUALIZACIONES</Text>
            <BubbleCard color={THEME.colors.cardAlt} depth={4} contentStyle={{ padding: 14, alignItems: 'center', gap: 10 }}>
              <Text style={styles.versionText}>LifeTracker v1.1.0</Text>
              <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
                <SquishyButton
                  color={THEME.colors.yellowBright}
                  onPress={() => setChangelogVisible(true)}
                  style={{ flex: 1 }}
                  contentStyle={{ paddingVertical: 10, alignItems: 'center' }}
                >
                  <Text style={styles.smallBtnText}>📋 Novedades</Text>
                </SquishyButton>
                <SquishyButton
                  color={THEME.colors.purple}
                  onPress={checkOTAUpdates}
                  disabled={isCheckingOTA}
                  style={{ flex: 1.2 }}
                  contentStyle={{ paddingVertical: 10, alignItems: 'center' }}
                >
                  {isCheckingOTA ? (
                    <ActivityIndicator size="small" color={THEME.colors.ink} />
                  ) : (
                    <Text style={styles.smallBtnText}>🔄 Buscar OTA</Text>
                  )}
                </SquishyButton>
              </View>

              {otaDownloaded && (
                <SquishyButton
                  color={THEME.colors.tasks}
                  onPress={() => Updates.reloadAsync()}
                  style={{ width: '100%' }}
                  contentStyle={{ paddingVertical: 10, alignItems: 'center' }}
                >
                  <Text style={styles.smallBtnText}>Reiniciar para aplicar</Text>
                </SquishyButton>
              )}
            </BubbleCard>
          </ScrollView>

          <SquishyButton
            color={THEME.colors.yellowBright}
            onPress={onClose}
            style={{ marginTop: 10 }}
            contentStyle={{ paddingVertical: 12, alignItems: 'center' }}
          >
            <Text style={styles.closeBtnText}>LISTO</Text>
          </SquishyButton>
        </View>
      </View>

      <Modal visible={changelogVisible} transparent animationType="fade" onRequestClose={() => setChangelogVisible(false)}>
        <View style={styles.overlay}>
          <BubbleCard color={THEME.colors.card} style={{ width: '88%' }}>
            <Text style={styles.title}>📋 Changelog v1.1.0</Text>
            <ScrollView style={{ maxHeight: 300, marginVertical: 12 }}>
              <Text style={styles.changelogBody}>
                • App: eliminada la vibración táctil (haptics), diálogos de confirmación estilo chicle y textos vacíos más neutros.{'\n\n'}
                • Resumen: cabecera limpia sin iconos decorativos extra.{'\n\n'}
                • Tareas: solo Fijadas y No fijadas (sin filtros), rueda de fecha para auto-fijado y tareas tipo lista con sub-elementos tachables.{'\n\n'}
                • Alarmas: botones flotantes Rápida y Nueva, rueda de hora con cuenta atrás, reto matemático con barras configurable por cada alarma del grupo, volumen, vibración fuerte, tonos integrados y carga de MP3, borrar al sonar, y prueba dentro de edición.{'\n\n'}
                • Calendario: navegación rápida por mes/año, estilos personalizados (emoji + color) guardables, hora de aviso 00:00 por defecto y 8 opciones compactas de aviso.
              </Text>
            </ScrollView>
            <SquishyButton
              color={THEME.colors.yellowBright}
              onPress={() => setChangelogVisible(false)}
              contentStyle={{ paddingVertical: 10, alignItems: 'center' }}
            >
              <Text style={styles.closeBtnText}>CERRAR</Text>
            </SquishyButton>
          </BubbleCard>
        </View>
      </Modal>

      <BubbleDialog
        visible={!!dialog}
        title={dialog?.title || ''}
        message={dialog?.message || ''}
        confirmLabel="Aceptar"
        onConfirm={() => setDialog(null)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(43, 30, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxHeight: '88%',
    backgroundColor: THEME.colors.modal,
    borderRadius: 28,
    borderWidth: 3,
    borderBottomWidth: 7,
    borderColor: THEME.colors.ink,
    padding: 18,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontFamily: THEME.fonts.display, fontSize: 22, color: THEME.colors.ink },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.colors.cardAlt,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupLabel: { fontFamily: THEME.fonts.heading, fontSize: 12, color: THEME.colors.inkSoft, marginBottom: 6, marginLeft: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowTitle: { fontFamily: THEME.fonts.heading, fontSize: 14, color: THEME.colors.ink },
  rowSub: { fontFamily: THEME.fonts.body, fontSize: 12, color: THEME.colors.inkSoft, marginTop: 2, lineHeight: 17 },
  smallBtnText: { fontFamily: THEME.fonts.heading, fontSize: 12.5, color: THEME.colors.ink },
  versionText: { fontFamily: THEME.fonts.display, fontSize: 16, color: THEME.colors.ink },
  closeBtnText: { fontFamily: THEME.fonts.display, fontSize: 16, color: THEME.colors.ink },
  changelogBody: { fontFamily: THEME.fonts.body, fontSize: 13.5, color: THEME.colors.ink, lineHeight: 20 },
});
