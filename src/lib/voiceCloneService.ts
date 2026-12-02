import { VoiceExpression } from '../types/voxmaster';
import { cleanScriptForSpeech } from '../utils/audioEngine';

const STORAGE_KEY_API = 'klikvoice_elevenlabs_api_key';
const STORAGE_KEY_CUSTOM_SERVER = 'klikvoice_custom_voice_server_url';

export function getCustomVoiceServerUrl(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_CUSTOM_SERVER);
    if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
  } catch {
    // ignore localStorage errors
  }
  return '';
}

export function setCustomVoiceServerUrl(url: string): void {
  try {
    const cleaned = url.trim().replace(/\/+$/, '');
    if (cleaned) {
      localStorage.setItem(STORAGE_KEY_CUSTOM_SERVER, cleaned);
    } else {
      localStorage.removeItem(STORAGE_KEY_CUSTOM_SERVER);
    }
  } catch {
    // ignore
  }
}

export function getVoiceCloneApiKey(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_API);
    if (saved && saved.trim()) return saved.trim();
  } catch {
    // ignore localStorage errors
  }
  const envKey = (import.meta.env as Record<string, string | undefined>)
    .VITE_ELEVENLABS_API_KEY;
  return envKey?.trim() || '';
}

export function setVoiceCloneApiKey(apiKey: string): void {
  try {
    const cleaned = apiKey.trim();
    if (cleaned) {
      localStorage.setItem(STORAGE_KEY_API, cleaned);
    } else {
      localStorage.removeItem(STORAGE_KEY_API);
    }
  } catch {
    // ignore
  }
}

export interface AudioAnalysisResult {
  durationSec: number;
  waveform: number[];
  pitchPreset: number;
}

/**
 * Extracts real duration, 14-bar spectral waveform, and estimated pitch preset
 * from an uploaded MP3/WAV file or recorded audio blob in the browser.
 */
export async function analyzeAudioBlob(
  fileOrBlob: Blob,
  fallbackGender: 'Pria' | 'Wanita'
): Promise<AudioAnalysisResult> {
  const defaultResult: AudioAnalysisResult = {
    durationSec: 15,
    waveform: [42, 68, 88, 54, 96, 64, 48, 86, 72, 52, 82, 92, 50, 30],
    pitchPreset: fallbackGender === 'Wanita' ? 1.12 : 0.96,
  };

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return defaultResult;

    const ctx = new AudioCtx();
    try {
      const arrayBuf = await fileOrBlob.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
      const channelData = audioBuf.getChannelData(0);
      const durationSec = Math.max(1, Math.round(audioBuf.duration));

      // Compute 14-bar amplitude waveform
      const bars = 14;
      const blockSize = Math.max(1, Math.floor(channelData.length / bars));
      const rawPeaks: number[] = [];
      for (let i = 0; i < bars; i++) {
        let sum = 0;
        const start = i * blockSize;
        const step = Math.max(1, Math.floor(blockSize / 200));
        let count = 0;
        for (let j = start; j < start + blockSize && j < channelData.length; j += step) {
          sum += Math.abs(channelData[j]);
          count++;
        }
        rawPeaks.push(count > 0 ? sum / count : 0.1);
      }
      const maxPeak = Math.max(...rawPeaks, 0.01);
      const waveform = rawPeaks.map((p) =>
        Math.max(18, Math.min(100, Math.round((p / maxPeak) * 100)))
      );

      // Estimate zero-crossing rate on a voiced segment for rough pitch guidance
      const midStart = Math.floor(channelData.length * 0.2);
      const segLen = Math.min(audioBuf.sampleRate * 2, channelData.length - midStart);
      let crossings = 0;
      for (let i = midStart + 1; i < midStart + segLen; i++) {
        if (
          (channelData[i - 1] >= 0 && channelData[i] < 0) ||
          (channelData[i - 1] < 0 && channelData[i] >= 0)
        ) {
          crossings++;
        }
      }
      const zcrHz = segLen > 0 ? (crossings / 2) / (segLen / audioBuf.sampleRate) : 160;
      // Map typical fundamental/ZCR range smoothly into 0.80 - 1.25 browser pitch factor
      const normalized = Math.max(0.82, Math.min(1.22, 0.85 + (zcrHz - 110) / 1400));

      return {
        durationSec,
        waveform,
        pitchPreset: Number(normalized.toFixed(2)),
      };
    } finally {
      ctx.close().catch(() => {});
    }
  } catch {
    return defaultResult;
  }
}

export async function analyzeWaveform48FromBlob(
  blob: Blob
): Promise<{ durationSec: number; waveform: number[] }> {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) {
      return { durationSec: 6, waveform: [] };
    }
    const ctx = new AudioCtx();
    try {
      const arrayBuf = await blob.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
      const channelData = audioBuf.getChannelData(0);
      const bars = 48;
      const blockSize = Math.max(1, Math.floor(channelData.length / bars));
      const peaks: number[] = [];
      for (let i = 0; i < bars; i++) {
        let sum = 0;
        const start = i * blockSize;
        const step = Math.max(1, Math.floor(blockSize / 120));
        let count = 0;
        for (let j = start; j < start + blockSize && j < channelData.length; j += step) {
          sum += Math.abs(channelData[j]);
          count++;
        }
        peaks.push(count > 0 ? sum / count : 0.1);
      }
      const maxPeak = Math.max(...peaks, 0.01);
      return {
        durationSec: Math.max(1, Math.round(audioBuf.duration)),
        waveform: peaks.map((p) =>
          Math.max(16, Math.min(100, Math.round((p / maxPeak) * 100)))
        ),
      };
    } finally {
      ctx.close().catch(() => {});
    }
  } catch {
    return { durationSec: 6, waveform: [] };
  }
}

async function parseElevenLabsError(
  response: Response,
  actionLabel: string
): Promise<string> {
  let rawDetail = `HTTP ${response.status}`;
  try {
    const errJson = await response.json();
    rawDetail =
      errJson?.detail?.message ||
      (typeof errJson?.detail === 'string' ? errJson.detail : '') ||
      errJson?.message ||
      rawDetail;
  } catch {
    // ignore json parse failure
  }

  const lower = rawDetail.toLowerCase();
  if (lower.includes('voices_write')) {
    return `${actionLabel} gagal: API Key ElevenLabs Anda belum memiliki izin "Voices: Write" (voices_write). Buka elevenlabs.io → API Keys, buat/edit API Key dengan izin Voices (Read & Write) serta Text to Speech, atau pilih mode Full Access.`;
  }
  if (lower.includes('text_to_speech')) {
    return `${actionLabel} gagal: API Key ElevenLabs belum memiliki izin "Text to Speech". Aktifkan izin tersebut pada pengaturan API Key di ElevenLabs.`;
  }
  if (
    lower.includes('can_not_use_instant_voice_cloning') ||
    lower.includes('instant voice cloning') ||
    lower.includes('subscription')
  ) {
    return `${actionLabel} gagal: Akun ElevenLabs Anda belum mendukung Instant Voice Cloning via API (memerlukan paket Starter ke atas).`;
  }
  if (response.status === 401 || lower.includes('invalid api key')) {
    return `${actionLabel} gagal: API Key ElevenLabs tidak valid atau sudah kedaluwarsa.`;
  }
  if (lower.includes('quota')) {
    return `${actionLabel} gagal: Kuota kredit karakter ElevenLabs Anda telah habis.`;
  }
  return `${actionLabel} gagal: ${rawDetail}`;
}

/**
 * Creates a real Instant Voice Clone on ElevenLabs from the uploaded MP3/WAV file.
 */
export async function createElevenLabsVoiceClone(params: {
  apiKey: string;
  name: string;
  description?: string;
  file: Blob;
  fileName: string;
}): Promise<{ voiceId: string }> {
  const formData = new FormData();
  formData.append('name', `KlikVoice - ${params.name.trim()}`);
  formData.append(
    'description',
    params.description?.trim() || 'Master suara KlikVoice AI Studio'
  );
  formData.append('remove_background_noise', 'true');
  formData.append('files', params.file, params.fileName);

  const response = await fetch('https://api.elevenlabs.io/v1/voices/add', {
    method: 'POST',
    headers: {
      'xi-api-key': params.apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(
      await parseElevenLabsError(response, 'ElevenLabs Voice Cloning')
    );
  }

  const data = (await response.json()) as { voice_id?: string };
  if (!data.voice_id) {
    throw new Error('ElevenLabs tidak mengembalikan voice_id.');
  }
  return { voiceId: data.voice_id };
}

/**
 * Generates real spoken MP3 audio using the cloned ElevenLabs voice_id.
 */
export async function synthesizeElevenLabsSpeech(params: {
  apiKey: string;
  voiceId: string;
  text: string;
  emotion: VoiceExpression;
  depth: number;
}): Promise<{ audioBlob: Blob; durationSec: number; waveform: number[] }> {
  const cleanedText = cleanScriptForSpeech(params.text);
  if (!cleanedText) {
    throw new Error('Naskah kosong.');
  }

  const stabilityMap: Record<VoiceExpression, number> = {
    formal: 0.72,
    ramah: 0.52,
    santai: 0.45,
    dramatis: 0.3,
  };

  const styleMap: Record<VoiceExpression, number> = {
    formal: 0.15,
    ramah: 0.35,
    santai: 0.25,
    dramatis: 0.65,
  };

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
      params.voiceId
    )}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': params.apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: cleanedText,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: stabilityMap[params.emotion] ?? 0.55,
          similarity_boost: Math.min(0.95, 0.72 + params.depth * 0.04),
          style: styleMap[params.emotion] ?? 0.25,
          use_speaker_boost: true,
        },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(await parseElevenLabsError(response, 'Sintesis suara AI'));
  }

  const audioBlob = await response.blob();
  const analyzed = await analyzeWaveform48FromBlob(audioBlob);
  return {
    audioBlob,
    durationSec: analyzed.durationSec,
    waveform: analyzed.waveform,
  };
}

export interface ElevenLabsVoiceOption {
  voiceId: string;
  name: string;
  category: string;
}

/**
 * Lists voices already available in the user's ElevenLabs account (works on Free plan too).
 */
export async function listElevenLabsVoices(
  apiKey: string
): Promise<ElevenLabsVoiceOption[]> {
  const response = await fetch('https://api.elevenlabs.io/v1/voices', {
    method: 'GET',
    headers: {
      'xi-api-key': apiKey,
    },
  });

  if (!response.ok) {
    throw new Error(
      await parseElevenLabsError(response, 'Memuat daftar suara ElevenLabs')
    );
  }

  const data = (await response.json()) as {
    voices?: Array<{ voice_id?: string; name?: string; category?: string }>;
  };
  return (data.voices || [])
    .filter((v): v is { voice_id: string; name?: string; category?: string } =>
      Boolean(v.voice_id)
    )
    .map((v) => ({
      voiceId: v.voice_id,
      name: v.name || 'ElevenLabs Voice',
      category: v.category || 'premade',
    }));
}

function getTunnelHeaders(baseUrl: string): Record<string, string> {
  return baseUrl.toLowerCase().includes('ngrok')
    ? { 'ngrok-skip-browser-warning': 'true' }
    : {};
}

export async function testCustomVoiceServer(
  serverUrl: string
): Promise<{ ok: boolean; model: string; device?: string; ready?: boolean }> {
  const base = serverUrl.trim().replace(/\/+$/, '');
  if (!base) {
    throw new Error('Masukkan URL server kloning terlebih dahulu.');
  }

  const headers = getTunnelHeaders(base);

  try {
    const healthResp = await fetch(`${base}/health`, {
      method: 'GET',
      headers,
    });
    if (healthResp.ok) {
      const json = (await healthResp.json()) as {
        ok?: boolean;
        ready?: boolean;
        error?: string | null;
        model?: string;
        device?: string;
      };
      if (json.error) {
        throw new Error(`Server AI gagal memuat model: ${json.error}`);
      }
      return {
        ok: json.ok !== false,
        ready: json.ready !== false,
        model: json.model || 'KlikVoice Open-Source Clone Server',
        device: json.device,
      };
    }

    // Fallback check for standard daswer123/xtts-api-server
    const speakersResp = await fetch(`${base}/speakers`, {
      method: 'GET',
      headers,
    });
    if (speakersResp.ok) {
      return { ok: true, ready: true, model: 'xtts-api-server' };
    }
    throw new Error(`HTTP ${healthResp.status}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Koneksi gagal';
    if (msg.toLowerCase().includes('failed to fetch')) {
      throw new Error(
        `Tidak dapat terhubung ke ${base}. Pastikan semua sel Google Colab sedang berjalan (jangan di-Stop) dan URL tunnel terbaru sudah disalin.`
      );
    }
    throw new Error(`Tidak dapat terhubung ke ${base}: ${msg}`);
  }
}

export async function synthesizeWithCustomServer(params: {
  serverUrl: string;
  speakerAudioBlob?: Blob;
  speakerName: string;
  speakerFileName?: string;
  text: string;
  speed?: number;
}): Promise<{ audioBlob: Blob; durationSec: number; waveform: number[] }> {
  const base = params.serverUrl.trim().replace(/\/+$/, '');
  const cleanedText = cleanScriptForSpeech(params.text);
  if (!cleanedText) {
    throw new Error('Naskah kosong.');
  }

  let audioBlob: Blob | null = null;

  const headers = getTunnelHeaders(base);

  if (params.speakerAudioBlob) {
    const formData = new FormData();
    formData.append(
      'speaker_audio',
      params.speakerAudioBlob,
      params.speakerFileName || `${params.speakerName.trim() || 'master'}.mp3`
    );
    formData.append('text', cleanedText);
    formData.append('language', 'id');
    formData.append('speed', String(params.speed ?? 1.0));

    const cloneResp = await fetch(`${base}/clone_and_tts`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (cloneResp.ok) {
      audioBlob = await cloneResp.blob();
    } else if (cloneResp.status !== 404 && cloneResp.status !== 405) {
      let detail = `HTTP ${cloneResp.status}`;
      try {
        const errJson = await cloneResp.json();
        detail = errJson?.detail || errJson?.error || detail;
      } catch {
        // ignore
      }
      throw new Error(`Server Kloning Gratis gagal: ${detail}`);
    }
  }

  // Fallback for standard daswer123/xtts-api-server using speaker file name
  if (!audioBlob) {
    const xttsResp = await fetch(`${base}/tts_to_audio/`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: cleanedText,
        speaker_wav: params.speakerName.trim(),
        language: 'en',
      }),
    });

    if (!xttsResp.ok) {
      let detail = `HTTP ${xttsResp.status}`;
      try {
        const errJson = await xttsResp.json();
        detail = errJson?.detail || detail;
      } catch {
        // ignore
      }
      throw new Error(
        `Server XTTS gagal (${detail}). Pastikan server klikvoice_clone_server.py aktif atau file speaker tersedia di server.`
      );
    }
    audioBlob = await xttsResp.blob();
  }

  const analyzed = await analyzeWaveform48FromBlob(audioBlob);
  return {
    audioBlob,
    durationSec: analyzed.durationSec,
    waveform: analyzed.waveform,
  };
}
