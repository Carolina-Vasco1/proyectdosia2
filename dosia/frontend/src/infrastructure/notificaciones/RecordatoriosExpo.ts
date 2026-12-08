// ADAPTADOR DE NOTIFICACIONES: recordatorios locales diarios con expo-notifications.
// Son locales (no necesitan internet): suenan aunque no haya conexión.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { textoCantidad, type Medicamento } from '../../domain/medicamentos/Medicamento';
import type { Notificador } from '../../domain/ports';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const CANAL = 'alarma-tomas';

export class RecordatoriosExpo implements Notificador {
  private permiso: boolean | null = null;
  private firmaAnterior = '';

  private async pedirPermiso(): Promise<boolean> {
    if (this.permiso !== null) return this.permiso;
    if (Platform.OS === 'android') {
      // Canal tipo ALARMA: suena fuerte y aunque esté activado "No molestar"
      await Notifications.setNotificationChannelAsync(CANAL, {
        name: 'Alarma de pastillas',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 700, 500, 700, 500, 700],
        bypassDnd: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM },
      });
    }
    const { status } = await Notifications.requestPermissionsAsync();
    this.permiso = status === 'granted';
    return this.permiso;
  }

  async programarRecordatorios(meds: Medicamento[]): Promise<void> {
    if (Platform.OS === 'web') return;
    const firma = JSON.stringify(meds.map((m) => [m.id, m.nombre, m.dosis, m.cantidad, m.horarios]));
    if (firma === this.firmaAnterior) return; // nada cambió
    try {
      if (!(await this.pedirPermiso())) return;
      await Notifications.cancelAllScheduledNotificationsAsync();
      for (const m of meds) {
        for (const h of m.horarios) {
          const [hour, minute] = h.split(':').map(Number);
          await Notifications.scheduleNotificationAsync({
            content: {
              title: '⏰ ¡Es hora de tu pastilla!',
              body: `${m.nombre} ${m.dosis} · ${textoCantidad(m.cantidad)}`,
              sound: 'default',
              priority: Notifications.AndroidNotificationPriority.MAX,
              interruptionLevel: 'timeSensitive',
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour,
              minute,
              channelId: CANAL,
            },
          });
        }
      }
      this.firmaAnterior = firma;
    } catch (e) {
      console.warn('No se pudieron programar los recordatorios', e);
    }
  }
}
