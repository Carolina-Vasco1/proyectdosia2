// ADAPTADOR: alarma con sonido en bucle (expo-audio) + vibración (React Native).
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Platform, Vibration } from 'react-native';

import type { Alarma } from '../../domain/ports';

const PATRON_VIBRACION = [0, 700, 500];

export class AlarmaSonora implements Alarma {
  private reproductor: AudioPlayer | null = null;

  async sonar(): Promise<void> {
    try {
      // Suena aunque el iPhone esté en modo silencio
      await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true });
      if (!this.reproductor) {
        this.reproductor = createAudioPlayer(require('../../../assets/alarma.wav'));
      }
      this.reproductor.loop = true;
      this.reproductor.volume = 1;
      await this.reproductor.seekTo(0);
      this.reproductor.play();
    } catch (e) {
      console.warn('No se pudo reproducir la alarma', e);
    }
    if (Platform.OS !== 'web') Vibration.vibrate(PATRON_VIBRACION, true);
  }

  detener(): void {
    try {
      this.reproductor?.pause();
    } catch {
      // nada
    }
    if (Platform.OS !== 'web') Vibration.cancel();
  }
}
