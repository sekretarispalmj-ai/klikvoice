import { VoiceMaster } from '../types/voxmaster';

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatTimecodePadded(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function cleanScriptForSpeech(script: string): string {
  return script
    .replace(/\[jeda:[^\]]+\]/gi, ', ')
    .replace(/\[napas\]/gi, ', ')
    .replace(/\[tekanan\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function speakPreviewText(
  text: string,
  options?: {
    rate?: number;
    pitch?: number;
    gender?: 'Pria' | 'Wanita';
    onEnd?: () => void;
  }
): () => void {
  const cleaned = cleanScriptForSpeech(text);
  if (typeof window !== 'undefined' && 'speechSynthesis' in window && cleaned) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleaned);
      const voices = window.speechSynthesis.getVoices();
      const idVoices = voices.filter((v) =>
        v.lang.toLowerCase().startsWith('id')
      );
      const pool = idVoices.length > 0 ? idVoices : voices;
      let adjustedPitch = options?.pitch ?? 1.0;
      if (pool.length > 0) {
        if (options?.gender === 'Wanita') {
          const female = pool.find((v) =>
            /female|wanita|gadis|siti|damayanti|google bahasa indonesia/i.test(
              v.name
            )
          );
          utterance.voice = female || pool[0];
        } else {
          const male = pool.find((v) =>
            /male|pria|ardi|ardhi|andika|bayu|budi/i.test(v.name)
          );
          utterance.voice = male || pool[0];
          if (!male) {
            // Chrome Indonesia default voice is female; lower pitch for male fallback preview
            adjustedPitch = Math.min(adjustedPitch, 0.72);
          }
        }
      }
      utterance.lang = 'id-ID';
      utterance.rate = Math.min(2.0, Math.max(0.5, options?.rate ?? 1.0));
      utterance.pitch = Math.min(2.0, Math.max(0.5, adjustedPitch));
      utterance.onend = () => {
        options?.onEnd?.();
      };
      utterance.onerror = () => {
        options?.onEnd?.();
      };
      window.speechSynthesis.speak(utterance);
      return () => {
        window.speechSynthesis.cancel();
      };
    } catch {
      // Fallback below
    }
  }
  return () => {};
}

export function stopSpeechPreview(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

/**
 * Generates a valid PCM WAV Blob (44.1kHz mono) representing an acoustic
 * studio preview envelope so client-side audio download & HTMLAudio playback work reliably.
 */
export function createSynthesizedWavBlob(
  durationSec = 4,
  baseFreq = 190
): Blob {
  const sampleRate = 22050;
  const clampedDur = Math.min(12, Math.max(2, durationSec));
  const numSamples = Math.floor(sampleRate * clampedDur);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const envelope =
      Math.min(1, t * 8) *
      Math.min(1, (clampedDur - t) * 6) *
      (0.55 + 0.45 * Math.sin(2 * Math.PI * 2.8 * t));
    const formant =
      0.5 * Math.sin(2 * Math.PI * baseFreq * t) +
      0.28 * Math.sin(2 * Math.PI * (baseFreq * 1.5) * t) +
      0.14 * Math.sin(2 * Math.PI * (baseFreq * 2.02) * t);
    const sample = Math.max(-1, Math.min(1, formant * envelope * 0.25));
    view.setInt16(44 + i * 2, sample * 32767, true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function triggerAudioDownload(
  title: string,
  format: 'WAV' | 'MP3',
  voice?: VoiceMaster,
  durationSec = 5,
  existingUrl?: string
): void {
  const safeBase =
    title
      .trim()
      .replace(/[^a-zA-Z0-9\s_-]/g, '')
      .replace(/\s+/g, '_') || 'KlikVoice_Audio';
  const ext = format.toLowerCase();
  const filename = `${safeBase}.${ext}`;

  let url = existingUrl;
  let shouldRevoke = false;
  if (!url) {
    const baseFreq = voice?.gender === 'Wanita' ? 235 : 155;
    const blob = createSynthesizedWavBlob(durationSec, baseFreq);
    url = URL.createObjectURL(blob);
    shouldRevoke = true;
  }

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  if (shouldRevoke) {
    setTimeout(() => URL.revokeObjectURL(url!), 2000);
  }
}
