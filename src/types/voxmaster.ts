export type PageId =
  | 'dashboard'
  | 'buat-master-suara'
  | 'koleksi-suara'
  | 'studio-voice-over'
  | 'riwayat-hasil'
  | 'pengaturan';

export type VoiceCategory =
  | 'narasi-formal'
  | 'santai-ramah'
  | 'ekspresif'
  | 'karakter';

export type VoiceExpression = 'formal' | 'ramah' | 'santai' | 'dramatis';

export interface VoiceMaster {
  id: string;
  name: string;
  gender: 'Pria' | 'Wanita';
  createdAt: string;
  description: string;
  category: VoiceCategory;
  categoryLabel: string;
  avatarUrl: string;
  accentColor: 'primary' | 'tertiary' | 'secondary';
  badges: string[];
  sampleDurationLabel: string;
  sampleDurationSec: number;
  spectrumTitle: string;
  sampleText: string;
  waveform: number[];
  pitchPreset: number;
  ratePreset: number;
  sourceType?: 'record' | 'upload' | 'preset';
  sourceFileName?: string;
  sourceFileSizeMb?: number;
  audioUrl?: string;
  externalVoiceId?: string;
  cloneProvider?: 'elevenlabs' | 'local';
  isCustom?: boolean;
}

export interface VoiceOverItem {
  id: string;
  title: string;
  categoryLabel: string;
  voiceId: string;
  voiceName: string;
  voiceSubtitle: string;
  voiceAvatarUrl: string;
  voiceAccent: 'primary' | 'secondary' | 'tertiary';
  dateLabel: string;
  timestampLabel: string;
  status: 'Diproses' | 'Selesai' | 'Gagal';
  durationLabel: string;
  durationSec: number;
  format: 'WAV' | 'MP3';
  specLine: string;
  shortSpec: string;
  channelBadge: string;
  sizeMb: number;
  script: string;
  waveform: number[];
  speed?: number;
  pitch?: number;
  depth?: number;
  emotion?: VoiceExpression;
  denoise?: boolean;
  normalize?: boolean;
  audioUrl?: string;
}

export interface UserProfile {
  fullName: string;
  displayName: string;
  email: string;
  roleLabel: string;
  userId: string;
  avatarUrl: string;
  language: string;
  timezone: string;
  defaultQuality: 'master-48' | 'podcast-44' | 'draft';
  lastUpdated: string;
  maxVoiceSlots: number;
  storageQuotaGb: number;
  neuralTokenQuota: number;
  neuralTokenUsed: number;
  licenseStatus: string;
}

export interface StudioParams {
  voiceId: string;
  script: string;
  speed: number;
  pitch: number;
  depth: number;
  emotion: VoiceExpression;
  denoise: boolean;
  normalize: boolean;
}
