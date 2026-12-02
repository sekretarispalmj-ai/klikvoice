import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import type { User } from '@supabase/supabase-js';
import {
  PageId,
  StudioParams,
  UserProfile,
  VoiceCategory,
  VoiceMaster,
  VoiceOverItem,
} from '../types/voxmaster';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  BUCKET_OUTPUTS,
  BUCKET_SAMPLES,
  deleteVoiceMasterInDb,
  deleteVoiceOverInDb,
  fetchOrCreateProfile,
  fetchVoiceMasters,
  fetchVoiceOvers,
  formatSupabaseError,
  insertVoiceMaster,
  insertVoiceOver,
  resolveSignedAudioUrl,
  updateProfileInDb,
  updateVoiceMasterClone,
  uploadAudioToStorage,
} from '../lib/supabaseService';
import {
  analyzeAudioBlob,
  createElevenLabsVoiceClone,
  getVoiceCloneApiKey,
} from '../lib/voiceCloneService';
import { speakPreviewText, stopSpeechPreview } from '../utils/audioEngine';

interface ToastState {
  message: string;
  type: 'success' | 'info' | 'error';
}

interface AuthResult {
  error?: string;
  needsConfirmation?: boolean;
}

interface VoxMasterContextValue {
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  isDataLoading: boolean;
  sessionUser: User | null;
  login: (input: { email: string; password: string }) => Promise<AuthResult>;
  register: (input: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<AuthResult>;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  currentPage: PageId;
  navigate: (page: PageId) => void;
  voices: VoiceMaster[];
  history: VoiceOverItem[];
  profile: UserProfile;
  studioParams: StudioParams;
  setStudioParams: React.Dispatch<React.SetStateAction<StudioParams>>;
  useVoiceInStudio: (voiceId: string, scriptOverride?: string) => void;
  addVoiceMaster: (input: {
    name: string;
    description: string;
    category: VoiceCategory;
    gender: 'Pria' | 'Wanita';
    durationSec: number;
    sourceType: 'record' | 'upload';
    sourceFileName?: string;
    sourceFileSizeMb?: number;
    audioUrl?: string;
    audioBlob?: Blob;
  }) => Promise<VoiceMaster & { cloneWarning?: string }>;
  cloneExistingVoiceMaster: (voiceId: string) => Promise<VoiceMaster>;
  linkExternalVoiceId: (
    voiceId: string,
    externalVoiceId: string
  ) => Promise<VoiceMaster>;
  deleteVoiceMaster: (voiceId: string) => Promise<void>;
  addVoiceOverResult: (
    item: Omit<VoiceOverItem, 'id' | 'dateLabel' | 'timestampLabel' | 'status'>,
    audioBlob?: Blob
  ) => Promise<VoiceOverItem>;
  deleteHistoryItem: (id: string) => Promise<void>;
  updateProfile: (next: Partial<UserProfile>) => Promise<void>;
  playingId: string | null;
  playSample: (
    id: string,
    text: string,
    options?: {
      rate?: number;
      pitch?: number;
      gender?: 'Pria' | 'Wanita';
      audioUrl?: string;
      storageBucket?: 'voice-samples' | 'voice-outputs';
      durationSec?: number;
    }
  ) => void;
  stopPlayback: () => void;
  toast: ToastState | null;
  showToast: (message: string, type?: ToastState['type']) => void;
  totalStorageGb: number;
  maxVoices: number;
}

const EMPTY_PROFILE: UserProfile = {
  fullName: 'Pengguna Studio',
  displayName: 'Pengguna',
  email: '',
  roleLabel: 'Kreator Pro',
  userId: '-',
  avatarUrl: '',
  language: 'Bahasa Indonesia',
  timezone: '(GMT+07:00) Asia/Jakarta (WIB)',
  defaultQuality: 'master-48',
  lastUpdated: '-',
  maxVoiceSlots: 5,
  storageQuotaGb: 10,
  neuralTokenQuota: 25000,
  neuralTokenUsed: 0,
  licenseStatus: 'Aktif Hingga 2027 • Akses Penuh Kloning Suara 48kHz',
};

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Email atau kata sandi salah.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Silakan cek kotak masuk email Anda.';
  }
  if (lower.includes('user already registered')) {
    return 'Alamat email ini sudah terdaftar. Silakan masuk.';
  }
  if (lower.includes('password should be at least')) {
    return 'Kata sandi harus terdiri dari minimal 6 karakter.';
  }
  return message;
}

const VoxMasterContext = createContext<VoxMasterContextValue | undefined>(
  undefined
);

export const VoxMasterProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [sessionUser, setSessionUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [isDataLoading, setIsDataLoading] = useState<boolean>(false);

  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [voices, setVoices] = useState<VoiceMaster[]>([]);
  const [history, setHistory] = useState<VoiceOverItem[]>([]);
  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [studioParams, setStudioParams] = useState<StudioParams>({
    voiceId: '',
    script:
      'Selamat datang di KlikVoice. Kami siap membantu menghasilkan voice over berkualitas studio 48kHz.',
    speed: 1.0,
    pitch: 0,
    depth: 3,
    emotion: 'formal',
    denoise: true,
    normalize: true,
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, type: ToastState['type'] = 'success') => {
      setToast({ message, type });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3400);
    },
    []
  );

  const stopPlayback = useCallback(() => {
    stopSpeechPreview();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPlayingId(null);
  }, []);

  const loadUserData = useCallback(
    async (user: User) => {
      setIsDataLoading(true);
      try {
        const [loadedProfile, loadedVoices, loadedHistory] = await Promise.all([
          fetchOrCreateProfile(user),
          fetchVoiceMasters(user.id),
          fetchVoiceOvers(user.id),
        ]);
        setProfile(loadedProfile);
        setVoices(loadedVoices);
        setHistory(loadedHistory);
        setStudioParams((prev) => ({
          ...prev,
          voiceId:
            loadedVoices.some((v) => v.id === prev.voiceId)
              ? prev.voiceId
              : loadedVoices[0]?.id || '',
        }));
      } catch (err) {
        const msg = formatSupabaseError(
          err,
          'Gagal memuat data dari Supabase.'
        );
        showToast(msg, 'error');
      } finally {
        setIsDataLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsAuthLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const user = data.session?.user ?? null;
        setSessionUser(user);
        setIsAuthLoading(false);
      })
      .catch(() => {
        if (mounted) setIsAuthLoading(false);
      });

    const { data: authSub } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!mounted) return;
        setSessionUser(session?.user ?? null);
        setIsAuthLoading(false);
      }
    );

    return () => {
      mounted = false;
      authSub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (sessionUser) {
      loadUserData(sessionUser);
    } else {
      setVoices([]);
      setHistory([]);
      setProfile(EMPTY_PROFILE);
      setStudioParams((prev) => ({ ...prev, voiceId: '' }));
    }
  }, [sessionUser, loadUserData]);

  const refreshData = useCallback(async () => {
    if (sessionUser) {
      await loadUserData(sessionUser);
    }
  }, [sessionUser, loadUserData]);

  const login = useCallback(
    async (input: { email: string; password: string }): Promise<AuthResult> => {
      const { error } = await supabase.auth.signInWithPassword({
        email: input.email.trim(),
        password: input.password,
      });
      if (error) {
        return { error: translateAuthError(error.message) };
      }
      setCurrentPage('dashboard');
      showToast('Berhasil masuk ke KlikVoice Studio.');
      return {};
    },
    [showToast]
  );

  const register = useCallback(
    async (input: {
      fullName: string;
      email: string;
      password: string;
    }): Promise<AuthResult> => {
      const { data, error } = await supabase.auth.signUp({
        email: input.email.trim(),
        password: input.password,
        options: {
          data: {
            full_name: input.fullName.trim(),
          },
        },
      });
      if (error) {
        return { error: translateAuthError(error.message) };
      }
      if (!data.session) {
        return { needsConfirmation: true };
      }
      setCurrentPage('dashboard');
      showToast('Akun berhasil dibuat! Selamat datang di KlikVoice.');
      return {};
    },
    [showToast]
  );

  const logout = useCallback(async () => {
    stopPlayback();
    await supabase.auth.signOut();
    setCurrentPage('dashboard');
    showToast('Anda telah keluar dari sesi studio.', 'info');
  }, [stopPlayback, showToast]);

  const playSample = useCallback(
    async (
      id: string,
      text: string,
      options?: {
        rate?: number;
        pitch?: number;
        gender?: 'Pria' | 'Wanita';
        audioUrl?: string;
        storageBucket?: 'voice-samples' | 'voice-outputs';
        durationSec?: number;
      }
    ) => {
      if (playingId === id) {
        stopPlayback();
        return;
      }
      stopPlayback();
      setPlayingId(id);

      if (options?.audioUrl) {
        const bucket =
          options.storageBucket ||
          (id.includes('hist') ? BUCKET_OUTPUTS : BUCKET_SAMPLES);
        const resolvedUrl = await resolveSignedAudioUrl(bucket, options.audioUrl);
        if (resolvedUrl) {
          const audio = new Audio(resolvedUrl);
          audioRef.current = audio;
          audio.playbackRate = options.rate ?? 1.0;
          audio.onended = () => {
            setPlayingId(null);
            audioRef.current = null;
          };
          audio.onerror = () => {
            setPlayingId(null);
            audioRef.current = null;
          };
          try {
            await audio.play();
            return;
          } catch {
            // fallback to speechSynthesis if browser blocks audio
          }
        }
      }

      speakPreviewText(text, {
        rate: options?.rate ?? 1.0,
        pitch: options?.pitch ?? 1.0,
        gender: options?.gender,
        onEnd: () => {
          setPlayingId(null);
          if (timerRef.current) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
          }
        },
      });

      const fallbackDuration = Math.min(18, Math.max(4, options?.durationSec ?? 8));
      timerRef.current = window.setTimeout(() => {
        setPlayingId((prev) => (prev === id ? null : prev));
      }, fallbackDuration * 1000);
    },
    [playingId, stopPlayback]
  );

  const navigate = useCallback(
    (page: PageId) => {
      stopPlayback();
      setCurrentPage(page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [stopPlayback]
  );

  const useVoiceInStudio = useCallback(
    (voiceId: string, scriptOverride?: string) => {
      setStudioParams((prev) => ({
        ...prev,
        voiceId,
        script: scriptOverride !== undefined ? scriptOverride : prev.script,
      }));
      navigate('studio-voice-over');
    },
    [navigate]
  );

  const addVoiceMaster = useCallback(
    async (input: {
      name: string;
      description: string;
      category: VoiceCategory;
      gender: 'Pria' | 'Wanita';
      durationSec: number;
      sourceType: 'record' | 'upload';
      sourceFileName?: string;
      sourceFileSizeMb?: number;
      audioUrl?: string;
      audioBlob?: Blob;
    }): Promise<VoiceMaster> => {
      if (!sessionUser) {
        throw new Error('Silakan masuk terlebih dahulu.');
      }
      if (profile.userId === '-') {
        const ensuredProfile = await fetchOrCreateProfile(sessionUser);
        setProfile(ensuredProfile);
      }

      let sampleAudioPath: string | undefined;
      let analyzedDuration = input.durationSec;
      let analyzedWaveform: number[] | undefined;
      let analyzedPitch: number | undefined;
      let externalVoiceId: string | undefined;
      let cloneProvider: 'elevenlabs' | 'local' = 'local';
      let cloneWarning: string | undefined;

      if (input.audioBlob) {
        const analysis = await analyzeAudioBlob(input.audioBlob, input.gender);
        analyzedDuration = analysis.durationSec || input.durationSec;
        analyzedWaveform = analysis.waveform;
        analyzedPitch = analysis.pitchPreset;

        const uploadName =
          input.sourceFileName ||
          `${input.name.trim().replace(/\s+/g, '_')}.webm`;
        sampleAudioPath = await uploadAudioToStorage(
          BUCKET_SAMPLES,
          sessionUser.id,
          input.audioBlob,
          uploadName
        );

        const apiKey = getVoiceCloneApiKey();
        if (apiKey) {
          try {
            const cloneRes = await createElevenLabsVoiceClone({
              apiKey,
              name: input.name,
              description: input.description,
              file: input.audioBlob,
              fileName: uploadName,
            });
            externalVoiceId = cloneRes.voiceId;
            cloneProvider = 'elevenlabs';
          } catch (cloneErr) {
            cloneWarning =
              cloneErr instanceof Error
                ? cloneErr.message
                : 'Kloning ElevenLabs gagal, file MP3 tetap disimpan ke Supabase.';
          }
        }
      }

      const created = await insertVoiceMaster(sessionUser.id, {
        name: input.name,
        description: input.description,
        category: input.category,
        gender: input.gender,
        durationSec: analyzedDuration,
        sourceType: input.sourceType,
        sourceFileName: input.sourceFileName,
        sourceFileSizeMb: input.sourceFileSizeMb,
        sampleAudioPath,
        waveform: analyzedWaveform,
        pitchPreset: analyzedPitch,
        externalVoiceId,
        cloneProvider,
        accentIndex: voices.length,
      });

      const withPreview: VoiceMaster & { cloneWarning?: string } = {
        ...created,
        audioUrl: created.audioUrl || input.audioUrl,
        cloneWarning,
      };
      setVoices((prev) => [withPreview, ...prev]);
      setStudioParams((prev) => ({
        ...prev,
        voiceId: withPreview.id,
      }));
      return withPreview;
    },
    [profile.userId, sessionUser, voices.length]
  );

  const cloneExistingVoiceMaster = useCallback(
    async (voiceId: string): Promise<VoiceMaster> => {
      if (!sessionUser) {
        throw new Error('Silakan masuk terlebih dahulu.');
      }
      const apiKey = getVoiceCloneApiKey();
      if (!apiKey) {
        throw new Error(
          'API Key ElevenLabs belum diisi. Masukkan di menu Pengaturan → Mesin AI Voice Cloning.'
        );
      }
      const voice = voices.find((v) => v.id === voiceId);
      if (!voice) {
        throw new Error('Master suara tidak ditemukan.');
      }
      if (!voice.audioUrl) {
        throw new Error(
          'Master suara ini belum memiliki file MP3/WAV di Supabase Storage. Buat master baru dengan unggah MP3.'
        );
      }

      const signedUrl = await resolveSignedAudioUrl(BUCKET_SAMPLES, voice.audioUrl);
      if (!signedUrl) {
        throw new Error('Gagal mengambil file audio sampel dari Supabase Storage.');
      }
      const resp = await fetch(signedUrl);
      if (!resp.ok) {
        throw new Error('Gagal mengunduh file audio sampel untuk dikloning.');
      }
      const blob = await resp.blob();
      const cloneRes = await createElevenLabsVoiceClone({
        apiKey,
        name: voice.name,
        description: voice.description,
        file: blob,
        fileName: voice.sourceFileName || `${voice.name}.mp3`,
      });
      const updated = await updateVoiceMasterClone(
        sessionUser.id,
        voice.id,
        cloneRes.voiceId,
        'elevenlabs'
      );
      setVoices((prev) => prev.map((v) => (v.id === voice.id ? updated : v)));
      return updated;
    },
    [sessionUser, voices]
  );

  const linkExternalVoiceId = useCallback(
    async (voiceId: string, externalVoiceId: string): Promise<VoiceMaster> => {
      if (!sessionUser) {
        throw new Error('Silakan masuk terlebih dahulu.');
      }
      const cleanedId = externalVoiceId.trim();
      if (!cleanedId) {
        throw new Error('Masukkan ElevenLabs Voice ID terlebih dahulu.');
      }
      const updated = await updateVoiceMasterClone(
        sessionUser.id,
        voiceId,
        cleanedId,
        'elevenlabs'
      );
      setVoices((prev) => prev.map((v) => (v.id === voiceId ? updated : v)));
      return updated;
    },
    [sessionUser]
  );

  const deleteVoiceMaster = useCallback(
    async (voiceId: string) => {
      if (!sessionUser) return;
      const target = voices.find((v) => v.id === voiceId);
      await deleteVoiceMasterInDb(sessionUser.id, voiceId, target?.audioUrl);
      setVoices((prev) => {
        const filtered = prev.filter((v) => v.id !== voiceId);
        if (studioParams.voiceId === voiceId) {
          setStudioParams((sp) => ({
            ...sp,
            voiceId: filtered[0]?.id || '',
          }));
        }
        return filtered;
      });
      showToast('Master suara dihapus dari koleksi.', 'info');
    },
    [sessionUser, showToast, studioParams.voiceId, voices]
  );

  const addVoiceOverResult = useCallback(
    async (
      item: Omit<VoiceOverItem, 'id' | 'dateLabel' | 'timestampLabel' | 'status'>,
      audioBlob?: Blob
    ): Promise<VoiceOverItem> => {
      if (!sessionUser) {
        throw new Error('Silakan masuk terlebih dahulu.');
      }
      if (profile.userId === '-') {
        const ensuredProfile = await fetchOrCreateProfile(sessionUser);
        setProfile(ensuredProfile);
      }

      let storedAudioPath = item.audioUrl;
      if (audioBlob) {
        const ext = item.format === 'MP3' ? 'mp3' : 'wav';
        storedAudioPath = await uploadAudioToStorage(
          BUCKET_OUTPUTS,
          sessionUser.id,
          audioBlob,
          `${item.title}.${ext}`
        );
      }

      const created = await insertVoiceOver(sessionUser.id, {
        ...item,
        audioUrl: storedAudioPath,
      });
      setHistory((prev) => [created, ...prev]);
      return created;
    },
    [profile.userId, sessionUser]
  );

  const deleteHistoryItem = useCallback(
    async (id: string) => {
      if (!sessionUser) return;
      const target = history.find((h) => h.id === id);
      await deleteVoiceOverInDb(sessionUser.id, id, target?.audioUrl);
      setHistory((prev) => prev.filter((h) => h.id !== id));
      showToast('Riwayat voice over dihapus.', 'info');
    },
    [history, sessionUser, showToast]
  );

  const updateProfile = useCallback(
    async (next: Partial<UserProfile>) => {
      if (!sessionUser) return;
      const updated = await updateProfileInDb(sessionUser.id, next);
      setProfile(updated);
    },
    [sessionUser]
  );

  const totalMb = history.reduce((acc, item) => acc + item.sizeMb, 0);
  const totalStorageGb = Number((totalMb / 1024).toFixed(2));
  const maxVoices = profile.maxVoiceSlots || 5;

  return (
    <VoxMasterContext.Provider
      value={{
        isAuthenticated: Boolean(sessionUser),
        isAuthLoading,
        isDataLoading,
        sessionUser,
        login,
        register,
        logout,
        refreshData,
        currentPage,
        navigate,
        voices,
        history,
        profile,
        studioParams,
        setStudioParams,
        useVoiceInStudio,
        addVoiceMaster,
        cloneExistingVoiceMaster,
        linkExternalVoiceId,
        deleteVoiceMaster,
        addVoiceOverResult,
        deleteHistoryItem,
        updateProfile,
        playingId,
        playSample,
        stopPlayback,
        toast,
        showToast,
        totalStorageGb,
        maxVoices,
      }}
    >
      {children}
    </VoxMasterContext.Provider>
  );
};

export function useVoxMaster(): VoxMasterContextValue {
  const ctx = useContext(VoxMasterContext);
  if (!ctx) {
    throw new Error('useVoxMaster must be used inside VoxMasterProvider');
  }
  return ctx;
}
