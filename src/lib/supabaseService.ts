import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import {
  UserProfile,
  VoiceCategory,
  VoiceExpression,
  VoiceMaster,
  VoiceOverItem,
} from '../types/voxmaster';
import { formatTimecode } from '../utils/audioEngine';

export const BUCKET_SAMPLES = 'voice-samples';
export const BUCKET_OUTPUTS = 'voice-outputs';

const CATEGORY_LABEL_MAP: Record<VoiceCategory, string> = {
  'narasi-formal': 'Narasi Formal',
  'santai-ramah': 'Santai & Ramah',
  ekspresif: 'Ekspresif',
  karakter: 'Karakter',
};

const DEFAULT_WAVE_14 = [35, 65, 85, 50, 95, 60, 40, 80, 60, 45, 75, 90, 45, 25];

export function formatSupabaseError(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  if (typeof err === 'object' && err !== null) {
    const e = err as {
      message?: string;
      details?: string;
      hint?: string;
      code?: string;
    };
    if (e.message) {
      const code = e.code ? `[${e.code}] ` : '';
      const extra = e.details ? ` — ${e.details}` : e.hint ? ` — ${e.hint}` : '';
      return `${code}${e.message}${extra}`;
    }
  }
  return fallback;
}

function formatDateIndo(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatTimestampIndo(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const datePart = d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart}, ${timePart} WIB`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapProfileRow(row: any): UserProfile {
  const fullName = row.full_name || 'Pengguna Studio';
  return {
    fullName,
    displayName: row.display_name || fullName.split(/\s+/)[0] || 'Pengguna',
    email: row.email || '',
    roleLabel: row.role_label || 'Kreator Pro',
    userId: row.user_code || row.id,
    avatarUrl: row.avatar_url || '',
    language: row.interface_language || 'Bahasa Indonesia',
    timezone: row.timezone || '(GMT+07:00) Asia/Jakarta (WIB)',
    defaultQuality: row.default_render_quality || 'master-48',
    lastUpdated: formatTimestampIndo(row.updated_at),
    maxVoiceSlots: Number(row.max_voice_slots ?? 5),
    storageQuotaGb: Number(row.storage_quota_gb ?? 10),
    neuralTokenQuota: Number(row.neural_token_quota ?? 25000),
    neuralTokenUsed: Number(row.neural_token_used ?? 0),
    licenseStatus:
      row.license_status ||
      'Aktif Hingga 2027 • Akses Penuh Kloning Suara 48kHz',
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapVoiceMasterRow(row: any): VoiceMaster {
  const durationSec = Number(row.sample_duration_sec ?? 14);
  const gender: 'Pria' | 'Wanita' = row.gender === 'Wanita' ? 'Wanita' : 'Pria';
  const category: VoiceCategory =
    row.category === 'santai-ramah' ||
    row.category === 'ekspresif' ||
    row.category === 'karakter'
      ? row.category
      : 'narasi-formal';

  return {
    id: row.id,
    name: row.name,
    gender,
    createdAt: formatDateIndo(row.created_at),
    description: row.description || '',
    category,
    categoryLabel:
      row.category_label || `${gender} • ${CATEGORY_LABEL_MAP[category]}`,
    avatarUrl: row.avatar_url || '',
    accentColor:
      row.accent_color === 'tertiary' || row.accent_color === 'secondary'
        ? row.accent_color
        : 'primary',
    badges: Array.isArray(row.badges) && row.badges.length > 0
      ? row.badges
      : ['Model Siap', '48kHz'],
    sampleDurationLabel: formatTimecode(durationSec),
    sampleDurationSec: durationSec,
    spectrumTitle: row.spectrum_title || 'Spektrum Vokal',
    sampleText:
      row.sample_text ||
      `Halo, ini adalah master suara ${row.name} yang siap digunakan di studio voice over.`,
    waveform:
      Array.isArray(row.waveform) && row.waveform.length > 0
        ? row.waveform.map(Number)
        : DEFAULT_WAVE_14,
    pitchPreset: Number(row.pitch_preset ?? (gender === 'Wanita' ? 1.12 : 0.96)),
    ratePreset: Number(row.rate_preset ?? 1.0),
    sourceType: row.source_type,
    sourceFileName: row.source_file_name || undefined,
    sourceFileSizeMb:
      row.source_file_size_mb != null ? Number(row.source_file_size_mb) : undefined,
    audioUrl: row.sample_audio_url || undefined,
    externalVoiceId: row.external_voice_id || undefined,
    cloneProvider:
      row.clone_provider === 'elevenlabs' ? 'elevenlabs' : 'local',
    isCustom: Boolean(row.is_custom ?? true),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapVoiceOverRow(row: any): VoiceOverItem {
  const durationSec = Number(row.duration_sec ?? 0);
  const format: 'WAV' | 'MP3' = row.format === 'MP3' ? 'MP3' : 'WAV';
  const sizeMb = Number(row.size_mb ?? 0);

  return {
    id: row.id,
    title: row.title,
    categoryLabel: row.category_label || 'Produksi Studio VO',
    voiceId: row.voice_master_id || '',
    voiceName: row.voice_name_snapshot || 'Master Suara',
    voiceSubtitle: row.voice_subtitle_snapshot || 'Model Suara AI',
    voiceAvatarUrl: row.voice_avatar_snapshot || '',
    voiceAccent: format === 'WAV' ? 'primary' : 'secondary',
    dateLabel: formatDateIndo(row.created_at),
    timestampLabel: formatTimestampIndo(row.created_at),
    status:
      row.status === 'Diproses' || row.status === 'Gagal'
        ? row.status
        : 'Selesai',
    durationLabel: formatTimecode(durationSec),
    durationSec,
    format,
    specLine:
      row.spec_line ||
      (format === 'WAV'
        ? `WAV Lossless • 48.000 Hz • 24-Bit Stereo • ${sizeMb} MB`
        : `MP3 • 320 kbps • 48.000 Hz • ${sizeMb} MB`),
    shortSpec: format === 'WAV' ? 'WAV 48kHz' : 'MP3 320kbps',
    channelBadge: row.channel_badge || 'L-R STEREO',
    sizeMb,
    script: row.script || '',
    waveform: Array.isArray(row.waveform) ? row.waveform.map(Number) : [],
    speed: row.speed != null ? Number(row.speed) : undefined,
    pitch: row.pitch != null ? Number(row.pitch) : undefined,
    depth: row.depth != null ? Number(row.depth) : undefined,
    emotion: row.emotion as VoiceExpression | undefined,
    denoise: row.denoise_enabled,
    normalize: row.normalize_enabled,
    audioUrl: row.audio_url || undefined,
  };
}

export async function fetchOrCreateProfile(user: User): Promise<UserProfile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (data) {
    return mapProfileRow(data);
  }

  const metaName =
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split('@')[0] ||
    'Pengguna Studio';
  const displayName = metaName.trim().split(/\s+/)[0] || metaName;

  const { data: inserted, error: insertError } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        full_name: metaName,
        display_name: displayName,
        email: user.email || '',
        avatar_url: (user.user_metadata?.avatar_url as string | undefined) || null,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (insertError) {
    throw insertError;
  }

  return mapProfileRow(inserted);
}

export async function updateProfileInDb(
  userId: string,
  next: Partial<UserProfile>
): Promise<UserProfile> {
  const payload: Record<string, unknown> = {};
  if (next.fullName !== undefined) {
    payload.full_name = next.fullName;
    payload.display_name =
      next.fullName.trim().split(/\s+/)[0] || next.fullName;
  }
  if (next.email !== undefined) payload.email = next.email;
  if (next.language !== undefined) payload.interface_language = next.language;
  if (next.timezone !== undefined) payload.timezone = next.timezone;
  if (next.defaultQuality !== undefined)
    payload.default_render_quality = next.defaultQuality;
  if (next.avatarUrl !== undefined) payload.avatar_url = next.avatarUrl || null;

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return mapProfileRow(data);
}

export async function fetchVoiceMasters(userId: string): Promise<VoiceMaster[]> {
  const { data, error } = await supabase
    .from('voice_masters')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(mapVoiceMasterRow);
}

export async function uploadAudioToStorage(
  bucket: string,
  userId: string,
  fileOrBlob: Blob,
  fileName: string
): Promise<string> {
  const safeName =
    fileName
      .trim()
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/_+/g, '_') || `audio_${Date.now()}.mp3`;
  const path = `${userId}/${Date.now()}_${safeName}`;
  const contentType =
    fileOrBlob.type ||
    (safeName.toLowerCase().endsWith('.wav')
      ? 'audio/wav'
      : safeName.toLowerCase().endsWith('.webm')
      ? 'audio/webm'
      : 'audio/mpeg');

  const { error } = await supabase.storage.from(bucket).upload(path, fileOrBlob, {
    contentType,
    upsert: false,
  });

  if (error) {
    throw error;
  }

  return path;
}

export async function resolveSignedAudioUrl(
  bucket: string,
  pathOrUrl?: string | null
): Promise<string | undefined> {
  if (!pathOrUrl) return undefined;
  if (
    pathOrUrl.startsWith('blob:') ||
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('https://')
  ) {
    return pathOrUrl;
  }

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(pathOrUrl, 3600);

  if (error || !data?.signedUrl) {
    return undefined;
  }
  return data.signedUrl;
}

export async function removeAudioFromStorage(
  bucket: string,
  pathOrUrl?: string | null
): Promise<void> {
  if (
    !pathOrUrl ||
    pathOrUrl.startsWith('blob:') ||
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('https://')
  ) {
    return;
  }
  await supabase.storage.from(bucket).remove([pathOrUrl]);
}

export async function insertVoiceMaster(
  userId: string,
  input: {
    name: string;
    description: string;
    category: VoiceCategory;
    gender: 'Pria' | 'Wanita';
    durationSec: number;
    sourceType: 'record' | 'upload';
    sourceFileName?: string;
    sourceFileSizeMb?: number;
    sampleAudioPath?: string;
    waveform?: number[];
    pitchPreset?: number;
    externalVoiceId?: string;
    cloneProvider?: 'elevenlabs' | 'local';
    accentIndex: number;
  }
): Promise<VoiceMaster> {
  const accents: Array<'primary' | 'tertiary' | 'secondary'> = [
    'primary',
    'tertiary',
    'secondary',
  ];
  const accentColor = accents[input.accentIndex % accents.length];
  const safeDur = Math.max(1, Math.round(input.durationSec || 15));
  const pitchPreset =
    input.pitchPreset ?? (input.gender === 'Wanita' ? 1.12 : 0.96);

  const basePayload: Record<string, unknown> = {
    user_id: userId,
    name: input.name.trim(),
    gender: input.gender,
    description:
      input.description.trim() ||
      'Model suara kustom hasil kloning neural 48kHz.',
    category: input.category,
    category_label: `${input.gender} • ${CATEGORY_LABEL_MAP[input.category]}`,
    source_type: input.sourceType,
    source_file_name: input.sourceFileName || null,
    source_file_size_mb: input.sourceFileSizeMb ?? null,
    sample_audio_url: input.sampleAudioPath || null,
    accent_color: accentColor,
    badges: [
      input.externalVoiceId ? 'AI Clone Aktif' : 'Model Siap',
      CATEGORY_LABEL_MAP[input.category],
      '48kHz',
    ],
    sample_duration_sec: safeDur,
    spectrum_title: 'Spektrum Vokal',
    sample_text: `Halo, ini adalah master suara ${input.name.trim()} yang siap digunakan untuk narasi dan voice over studio.`,
    waveform:
      input.waveform && input.waveform.length > 0
        ? input.waveform
        : DEFAULT_WAVE_14,
    pitch_preset: pitchPreset,
    rate_preset: 1.0,
    owner_consent_verified: true,
    owner_consent_at: new Date().toISOString(),
    is_custom: true,
    status: 'ready',
  };

  const fullPayload = {
    ...basePayload,
    external_voice_id: input.externalVoiceId || null,
    clone_provider: input.cloneProvider || 'local',
  };

  let { data, error } = await supabase
    .from('voice_masters')
    .insert(fullPayload)
    .select('*')
    .single();

  // Fallback if SQL migration for external_voice_id / clone_provider has not been run yet
  if (
    error &&
    (error.message?.includes('external_voice_id') ||
      error.message?.includes('clone_provider'))
  ) {
    const retry = await supabase
      .from('voice_masters')
      .insert(basePayload)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw error;
  return mapVoiceMasterRow(data);
}

export async function updateVoiceMasterClone(
  userId: string,
  voiceId: string,
  externalVoiceId: string,
  cloneProvider: 'elevenlabs' | 'local' = 'elevenlabs'
): Promise<VoiceMaster> {
  const { data, error } = await supabase
    .from('voice_masters')
    .update({
      external_voice_id: externalVoiceId,
      clone_provider: cloneProvider,
    })
    .eq('id', voiceId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return mapVoiceMasterRow(data);
}

export async function deleteVoiceMasterInDb(
  userId: string,
  voiceId: string,
  sampleAudioPath?: string
): Promise<void> {
  const { error } = await supabase
    .from('voice_masters')
    .delete()
    .eq('id', voiceId)
    .eq('user_id', userId);
  if (error) throw error;
  await removeAudioFromStorage(BUCKET_SAMPLES, sampleAudioPath);
}

export async function fetchVoiceOvers(userId: string): Promise<VoiceOverItem[]> {
  const { data, error } = await supabase
    .from('voice_overs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(mapVoiceOverRow);
}

export async function insertVoiceOver(
  userId: string,
  input: Omit<VoiceOverItem, 'id' | 'dateLabel' | 'timestampLabel' | 'status'>
): Promise<VoiceOverItem> {
  const { data, error } = await supabase
    .from('voice_overs')
    .insert({
      user_id: userId,
      voice_master_id: input.voiceId || null,
      voice_name_snapshot: input.voiceName,
      voice_subtitle_snapshot: input.voiceSubtitle,
      voice_avatar_snapshot: input.voiceAvatarUrl || null,
      title: input.title,
      category_label: input.categoryLabel,
      script: input.script,
      speed: input.speed ?? 1.0,
      pitch: input.pitch ?? 0,
      depth: input.depth ?? 3,
      emotion: input.emotion ?? 'formal',
      denoise_enabled: input.denoise ?? true,
      normalize_enabled: input.normalize ?? true,
      format: input.format,
      sample_rate_hz: 48000,
      channel_badge: input.channelBadge,
      duration_sec: input.durationSec,
      size_mb: input.sizeMb,
      spec_line: input.specLine,
      audio_url: input.audioUrl || null,
      waveform: input.waveform,
      status: 'Selesai',
    })
    .select('*')
    .single();

  if (error) throw error;
  return mapVoiceOverRow(data);
}

export async function deleteVoiceOverInDb(
  userId: string,
  id: string,
  audioPath?: string
): Promise<void> {
  const { error } = await supabase
    .from('voice_overs')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
  await removeAudioFromStorage(BUCKET_OUTPUTS, audioPath);
}
