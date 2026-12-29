import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { CustomTone } from './types';

export interface BuiltInTone {
  id: string;
  name: string;
  emoji: string;
  source: number;
}

export const BUILT_IN_TONES: BuiltInTone[] = [
  { id: 'clasico', name: 'Clásico', emoji: '⏰', source: require('../assets/sounds/clasico.wav') },
  { id: 'chicle_pop', name: 'Chicle Pop', emoji: '🍬', source: require('../assets/sounds/chicle_pop.wav') },
  { id: 'amanecer', name: 'Amanecer', emoji: '🌅', source: require('../assets/sounds/amanecer.wav') },
  { id: 'arcade', name: 'Arcade', emoji: '🎮', source: require('../assets/sounds/arcade.wav') },
  { id: 'pulso', name: 'Pulso', emoji: '🔔', source: require('../assets/sounds/pulso.wav') },
];

type AudioPlayerLike = ReturnType<typeof createAudioPlayer>;

let previewPlayer: AudioPlayerLike | null = null;
let ringingPlayer: AudioPlayerLike | null = null;

async function ensureAudioMode() {
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'doNotMix',
    });
  } catch {
    // Ignore in environments where audio mode configuration isn't supported
  }
}

export function getToneName(
  toneId: string | undefined,
  customTones: CustomTone[],
  fallbackName?: string
): string {
  if (fallbackName) return fallbackName;
  const builtIn = BUILT_IN_TONES.find((t) => t.id === toneId);
  if (builtIn) return builtIn.name;
  const custom = customTones.find((t) => t.id === toneId);
  if (custom) return custom.name;
  return BUILT_IN_TONES[0].name;
}

function resolveToneSource(toneId?: string, toneUri?: string | null): number | { uri: string } {
  if (toneUri) return { uri: toneUri };
  const builtIn = BUILT_IN_TONES.find((t) => t.id === toneId);
  return builtIn ? builtIn.source : BUILT_IN_TONES[0].source;
}

export function stopTonePreview(): void {
  if (!previewPlayer) return;
  try {
    previewPlayer.pause();
    previewPlayer.remove();
  } catch {
    // ignore cleanup errors
  }
  previewPlayer = null;
}

export async function playTonePreview(
  toneId: string,
  toneUri: string | null | undefined,
  volume: number
): Promise<void> {
  stopTonePreview();
  if (volume <= 0) return;
  try {
    await ensureAudioMode();
    const source = resolveToneSource(toneId, toneUri);
    const player = createAudioPlayer(source);
    player.loop = false;
    player.volume = Math.max(0, Math.min(1, volume / 100));
    previewPlayer = player;
    player.play();
  } catch (e) {
    console.log('Preview audio skipped:', e);
  }
}

export function stopRingingTone(): void {
  if (!ringingPlayer) return;
  try {
    ringingPlayer.pause();
    ringingPlayer.remove();
  } catch {
    // ignore cleanup errors
  }
  ringingPlayer = null;
}

export async function startRingingTone(
  toneId: string,
  toneUri: string | null | undefined,
  volume: number
): Promise<void> {
  stopTonePreview();
  stopRingingTone();
  if (volume <= 0) return;
  try {
    await ensureAudioMode();
    const source = resolveToneSource(toneId, toneUri);
    const player = createAudioPlayer(source);
    player.loop = true;
    player.volume = Math.max(0, Math.min(1, volume / 100));
    ringingPlayer = player;
    player.play();
  } catch (e) {
    console.log('Ringing audio skipped:', e);
  }
}
