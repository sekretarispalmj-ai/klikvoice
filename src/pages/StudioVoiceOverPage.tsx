import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useVoxMaster } from '../context/VoxMasterContext';
import { VoiceExpression } from '../types/voxmaster';
import { SafeImage } from '../components/SafeImage';
import {
  BUCKET_SAMPLES,
  formatSupabaseError,
  resolveSignedAudioUrl,
} from '../lib/supabaseService';
import {
  ElevenLabsVoiceOption,
  getCustomVoiceServerUrl,
  getVoiceCloneApiKey,
  listElevenLabsVoices,
  synthesizeElevenLabsSpeech,
  synthesizeWithCustomServer,
} from '../lib/voiceCloneService';
import {
  createSynthesizedWavBlob,
  formatTimecode,
  speakPreviewText,
  stopSpeechPreview,
  triggerAudioDownload,
} from '../utils/audioEngine';

const DEPTH_LABELS = [
  'Sangat Terang',
  'Treble Jernih',
  'Bass Hangat',
  'Dalam Berwibawa',
  'Sub-Bass Berat',
];

const EMOTION_OPTIONS: Array<{ value: VoiceExpression; label: string }> = [
  { value: 'formal', label: 'Formal & Tegas' },
  { value: 'ramah', label: 'Ramah & Hangat' },
  { value: 'santai', label: 'Santai & Santun' },
  { value: 'dramatis', label: 'Dramatis / Naratif' },
];

const DEFAULT_WAVE_48 = [
  25, 40, 65, 80, 95, 75, 50, 85, 100, 90, 70, 45, 30, 60, 80, 95, 70, 55, 85,
  90, 65, 40, 25, 50, 75, 80, 60, 45, 35, 70, 85, 60, 40, 25, 20, 50, 65, 45,
  30, 20, 48, 72, 60, 38, 52, 74, 42, 28,
];

export const StudioVoiceOverPage: React.FC = () => {
  const {
    voices,
    profile,
    studioParams,
    setStudioParams,
    addVoiceOverResult,
    cloneExistingVoiceMaster,
    linkExternalVoiceId,
    playingId,
    playSample,
    stopPlayback,
    showToast,
    navigate,
  } = useVoxMaster();

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const resultSectionRef = useRef<HTMLElement | null>(null);
  const playTimerRef = useRef<number | null>(null);
  const resultAudioRef = useRef<HTMLAudioElement | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isCloningExisting, setIsCloningExisting] = useState(false);
  const [showManualVoiceId, setShowManualVoiceId] = useState(false);
  const [manualVoiceIdInput, setManualVoiceIdInput] = useState('');
  const [elVoicesList, setElVoicesList] = useState<ElevenLabsVoiceOption[]>([]);
  const [loadingElVoices, setLoadingElVoices] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [resultTitle, setResultTitle] = useState('VO_Studio_Master');
  const [resultDurationSec, setResultDurationSec] = useState(6);
  const [generatedAtLabel, setGeneratedAtLabel] = useState('Siap Putar');
  const [resultWaveform, setResultWaveform] = useState<number[]>(DEFAULT_WAVE_48);
  const [generatedAudioBlob, setGeneratedAudioBlob] = useState<Blob | null>(null);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | undefined>(undefined);

  // Result player state
  const [isResultPlaying, setIsResultPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [volume, setVolume] = useState(85);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const selectedVoice = useMemo(
    () => voices.find((v) => v.id === studioParams.voiceId) || voices[0],
    [voices, studioParams.voiceId]
  );

  const { chars, words, estSec } = useMemo(() => {
    const raw = studioParams.script;
    const trimmed = raw.trim();
    const wCount = trimmed ? trimmed.split(/\s+/).length : 0;
    const baseSec = wCount > 0 ? Math.max(2, Math.round(wCount / (2.3 * studioParams.speed))) : 0;
    return { chars: raw.length, words: wCount, estSec: baseSec };
  }, [studioParams.script, studioParams.speed]);

  useEffect(() => {
    return () => {
      if (playTimerRef.current) window.clearInterval(playTimerRef.current);
      if (resultAudioRef.current) {
        resultAudioRef.current.pause();
        resultAudioRef.current = null;
      }
      if (generatedAudioUrl) {
        URL.revokeObjectURL(generatedAudioUrl);
      }
      stopSpeechPreview();
    };
  }, [generatedAudioUrl]);

  useEffect(() => {
    if (resultAudioRef.current) {
      resultAudioRef.current.volume = Math.max(0, Math.min(1, volume / 100));
    }
  }, [volume]);

  const stopResultPlayer = () => {
    if (playTimerRef.current) {
      window.clearInterval(playTimerRef.current);
      playTimerRef.current = null;
    }
    if (resultAudioRef.current) {
      resultAudioRef.current.pause();
    }
    stopSpeechPreview();
    setIsResultPlaying(false);
  };

  const seekResultTo = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(resultDurationSec, nextSec));
    setCurrentSec(clamped);
    if (resultAudioRef.current) {
      resultAudioRef.current.currentTime = clamped;
    }
  };

  const toggleResultPlay = () => {
    if (isResultPlaying) {
      stopResultPlayer();
      return;
    }

    stopPlayback();

    if (generatedAudioUrl) {
      if (!resultAudioRef.current || resultAudioRef.current.src !== generatedAudioUrl) {
        const audio = new Audio(generatedAudioUrl);
        resultAudioRef.current = audio;
        audio.ontimeupdate = () => {
          setCurrentSec(audio.currentTime);
        };
        audio.onended = () => {
          setIsResultPlaying(false);
          setCurrentSec(0);
        };
      }
      const audio = resultAudioRef.current;
      const startAt = currentSec >= resultDurationSec ? 0 : currentSec;
      audio.currentTime = startAt;
      audio.playbackRate = Math.max(0.5, Math.min(2.0, studioParams.speed));
      audio.volume = Math.max(0, Math.min(1, volume / 100));
      setIsResultPlaying(true);
      audio.play().catch((err) => {
        console.error('Result audio play error:', err);
        setIsResultPlaying(false);
        showToast('Gagal memutar audio hasil sintesis.', 'error');
      });
      return;
    }

    setIsResultPlaying(true);
    let startAt = currentSec >= resultDurationSec ? 0 : currentSec;
    setCurrentSec(startAt);

    const effectivePitch = Math.max(
      0.6,
      Math.min(
        1.7,
        (selectedVoice?.pitchPreset ?? 1.0) +
          studioParams.pitch / 100 -
          (studioParams.depth - 3) * 0.04
      )
    );

    speakPreviewText(studioParams.script, {
      rate: studioParams.speed,
      pitch: effectivePitch,
      gender: selectedVoice?.gender,
      onEnd: () => {
        if (playTimerRef.current) {
          window.clearInterval(playTimerRef.current);
          playTimerRef.current = null;
        }
        setIsResultPlaying(false);
        setCurrentSec(0);
      },
    });

    playTimerRef.current = window.setInterval(() => {
      startAt += 0.5;
      if (startAt >= resultDurationSec) {
        if (playTimerRef.current) {
          window.clearInterval(playTimerRef.current);
          playTimerRef.current = null;
        }
        setIsResultPlaying(false);
        setCurrentSec(resultDurationSec);
      } else {
        setCurrentSec(startAt);
      }
    }, 500);
  };

  const insertMarker = (tag: string) => {
    const el = textareaRef.current;
    if (!el) {
      setStudioParams((p) => ({ ...p, script: `${p.script} ${tag}`.trim() }));
      return;
    }
    const start = el.selectionStart ?? studioParams.script.length;
    const end = el.selectionEnd ?? studioParams.script.length;
    const val = studioParams.script;
    const next = `${val.slice(0, start)} ${tag} ${val.slice(end)}`.replace(/\s{2,}/g, ' ');
    setStudioParams((p) => ({ ...p, script: next }));
    setTimeout(() => {
      el.focus();
    }, 10);
  };

  const handleCloneSelectedVoice = async () => {
    if (!selectedVoice) return;
    setIsCloningExisting(true);
    try {
      const updated = await cloneExistingVoiceMaster(selectedVoice.id);
      showToast(
        `Master suara "${updated.name}" berhasil dikloning ke mesin AI Voice Cloning!`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengkloning master suara.',
        'error'
      );
    } finally {
      setIsCloningExisting(false);
    }
  };

  const handleLinkManualVoiceId = async (overrideId?: string) => {
    if (!selectedVoice) return;
    setIsCloningExisting(true);
    try {
      const targetId = (overrideId ?? manualVoiceIdInput).trim();
      const updated = await linkExternalVoiceId(selectedVoice.id, targetId);
      setManualVoiceIdInput('');
      setShowManualVoiceId(false);
      showToast(
        `ElevenLabs Voice ID berhasil ditautkan ke "${updated.name}"!`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menautkan Voice ID.',
        'error'
      );
    } finally {
      setIsCloningExisting(false);
    }
  };

  const handleLoadElevenLabsVoices = async () => {
    const apiKey = getVoiceCloneApiKey();
    if (!apiKey) {
      showToast('Masukkan API Key ElevenLabs di Pengaturan terlebih dahulu.', 'error');
      return;
    }
    setLoadingElVoices(true);
    try {
      const list = await listElevenLabsVoices(apiKey);
      setElVoicesList(list);
      if (list.length === 0) {
        showToast('Tidak ada daftar suara ditemukan di akun ElevenLabs Anda.', 'info');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memuat suara ElevenLabs.',
        'error'
      );
    } finally {
      setLoadingElVoices(false);
    }
  };

  const applyGeneratedAudioResult = (
    nextTitle: string,
    res: { audioBlob: Blob; durationSec: number; waveform: number[] },
    sourceLabel: string
  ) => {
    const objectUrl = URL.createObjectURL(res.audioBlob);
    setGeneratedAudioBlob(res.audioBlob);
    setGeneratedAudioUrl(objectUrl);
    setResultTitle(nextTitle);
    setResultDurationSec(Math.max(2, res.durationSec));
    setCurrentSec(0);
    setGeneratedAtLabel(sourceLabel);
    setResultWaveform(res.waveform.length > 0 ? res.waveform : DEFAULT_WAVE_48);
    setHasGenerated(true);
    showToast(
      `Naskah berhasil dibacakan dengan suara master "${selectedVoice?.name || 'Master'}"!`
    );
    resultSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  };

  const handleGenerate = async () => {
    if (!selectedVoice) {
      showToast(
        'Buat minimal satu Master Suara terlebih dahulu sebelum menghasilkan Voice Over.',
        'error'
      );
      return;
    }
    if (!studioParams.script.trim()) {
      showToast('Masukkan naskah terlebih dahulu sebelum menghasilkan suara.', 'error');
      textareaRef.current?.focus();
      return;
    }
    stopResultPlayer();
    if (resultAudioRef.current) {
      resultAudioRef.current.pause();
      resultAudioRef.current = null;
    }
    setIsGenerating(true);
    setSavedFlag(false);

    const firstWords = studioParams.script
      .trim()
      .replace(/\[[^\]]+\]/g, '')
      .trim()
      .split(/\s+/)
      .slice(0, 4)
      .join('_')
      .replace(/[^a-zA-Z0-9_]/g, '');
    const nextTitle = firstWords ? `VO_${firstWords}` : 'VO_Studio_Master';

    const customServerUrl = getCustomVoiceServerUrl();
    const apiKey = getVoiceCloneApiKey();

    try {
      if (customServerUrl && selectedVoice.audioUrl) {
        const signedUrl = await resolveSignedAudioUrl(
          BUCKET_SAMPLES,
          selectedVoice.audioUrl
        );
        const speakerAudioBlob = signedUrl
          ? await (await fetch(signedUrl)).blob()
          : undefined;

        const res = await synthesizeWithCustomServer({
          serverUrl: customServerUrl,
          speakerAudioBlob,
          speakerName: selectedVoice.name,
          speakerFileName:
            selectedVoice.sourceFileName || `${selectedVoice.name}.mp3`,
          text: studioParams.script,
          speed: studioParams.speed,
        });

        applyGeneratedAudioResult(
          nextTitle,
          res,
          'Baru saja • AI Voice Clone Gratis (Server Lokal/Colab)'
        );
        return;
      }

      if (selectedVoice.externalVoiceId && apiKey) {
        const res = await synthesizeElevenLabsSpeech({
          apiKey,
          voiceId: selectedVoice.externalVoiceId,
          text: studioParams.script,
          emotion: studioParams.emotion,
          depth: studioParams.depth,
        });

        applyGeneratedAudioResult(
          nextTitle,
          res,
          'Baru saja • Suara Kloning AI Asli'
        );
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, 900));
      setGeneratedAudioBlob(null);
      setGeneratedAudioUrl(undefined);
      setResultTitle(nextTitle);
      setResultDurationSec(Math.max(3, estSec));
      setCurrentSec(0);
      setGeneratedAtLabel('Baru saja • Preview Browser TTS');
      setResultWaveform(
        DEFAULT_WAVE_48.map((val, idx) =>
          Math.max(
            18,
            Math.min(100, val + ((idx * 7 + Math.round(studioParams.pitch)) % 24) - 12)
          )
        )
      );
      setHasGenerated(true);
      showToast(
        apiKey
          ? 'Preview browser dibuat. Klik "Aktifkan Kloning Suara Asli" pada kartu master untuk memakai suara MP3 asli.'
          : 'Preview suara browser dibuat. Atur API Key ElevenLabs di Pengaturan agar naskah dibacakan memakai suara MP3 master.'
      );
      resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mensintesis voice over.',
        'error'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveToHistory = async (format: 'WAV' | 'MP3' = 'WAV') => {
    if (!selectedVoice) return;
    setIsSaving(true);
    try {
      const effectiveFormat: 'WAV' | 'MP3' = generatedAudioBlob?.type.includes('mpeg')
        ? 'MP3'
        : format;
      const fallbackBlob =
        generatedAudioBlob ??
        createSynthesizedWavBlob(
          Math.min(10, resultDurationSec),
          selectedVoice.gender === 'Wanita' ? 320 : 210
        );
      const cleanTitle = resultTitle.replace(/_/g, ' ');
      const sizeMb = Number(
        Math.max(0.1, fallbackBlob.size / (1024 * 1024)).toFixed(2)
      );
      await addVoiceOverResult(
        {
          title: cleanTitle,
          categoryLabel: generatedAudioBlob
            ? 'Produksi AI Voice Clone'
            : 'Produksi Studio VO',
          voiceId: selectedVoice.id,
          voiceName: selectedVoice.name,
          voiceSubtitle: selectedVoice.categoryLabel,
          voiceAvatarUrl: selectedVoice.avatarUrl,
          voiceAccent: selectedVoice.accentColor,
          durationLabel: formatTimecode(resultDurationSec),
          durationSec: resultDurationSec,
          format: effectiveFormat,
          specLine:
            effectiveFormat === 'WAV'
              ? `WAV Lossless • 48.000 Hz • 24-Bit Stereo • ${sizeMb} MB`
              : `MP3 • AI Voice Clone • 44.100 Hz • ${sizeMb} MB`,
          shortSpec: effectiveFormat === 'WAV' ? 'WAV 48kHz' : 'MP3 AI Clone',
          channelBadge: 'L-R STEREO',
          sizeMb,
          script: studioParams.script,
          waveform: resultWaveform,
          speed: studioParams.speed,
          pitch: studioParams.pitch,
          depth: studioParams.depth,
          emotion: studioParams.emotion,
          denoise: studioParams.denoise,
          normalize: studioParams.normalize,
        },
        fallbackBlob
      );
      setSavedFlag(true);
      showToast('Audio hasil voice over tersimpan ke Supabase Storage & Riwayat!');
    } catch (err) {
      showToast(
        formatSupabaseError(err, 'Gagal menyimpan hasil ke Supabase.'),
        'error'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownload = (format: 'WAV' | 'MP3') => {
    setDownloadMenuOpen(false);
    const effectiveFormat = generatedAudioBlob?.type.includes('mpeg') ? 'MP3' : format;
    triggerAudioDownload(
      resultTitle,
      effectiveFormat,
      selectedVoice,
      Math.min(10, resultDurationSec),
      generatedAudioUrl
    );
    showToast(`Mengunduh ${resultTitle}.${effectiveFormat.toLowerCase()}...`);
  };

  const progressRatio =
    resultDurationSec > 0
      ? Math.min(1, Math.max(0, currentSec / resultDurationSec))
      : 0;

  return (
    <div className="px-4 py-6 sm:p-margin flex flex-col gap-space-xl max-w-7xl mx-auto w-full">
      {/* 1. Header & System Status */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-space-md">
        <div className="flex flex-col gap-space-xs">
          <div className="flex items-center gap-space-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-tertiary shadow-[0_0_8px_currentColor]" />
            <span className="font-label-sm text-label-sm text-tertiary tracking-widest uppercase">
              Studio Generasi Neural • TTS High-Fidelity
            </span>
          </div>
          <h1 className="font-headline-lg-mobile sm:font-headline-lg sm:text-headline-lg text-on-surface tracking-tight">
            Studio Voice Over
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Ubah naskah menjadi suara yang Anda inginkan dengan fidelitas studio 48kHz.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-space-xs">
          <div className="flex items-center gap-space-xs px-space-md py-space-xs rounded-xl bg-surface-container-high text-on-surface-variant font-label-md text-label-md">
            <span className="material-symbols-outlined text-body-lg text-tertiary">
              speed
            </span>
            <span>Latensi &lt; 140ms</span>
          </div>
          <div className="flex items-center gap-space-xs px-space-md py-space-xs rounded-xl bg-surface-container-high text-on-surface-variant font-label-md text-label-md">
            <span className="material-symbols-outlined text-body-lg text-primary">
              equalizer
            </span>
            <span>48kHz Lossless</span>
          </div>
          <div className="flex items-center gap-space-xs px-space-md py-space-xs rounded-xl bg-primary-container/20 text-primary font-label-md text-label-md">
            <span className="material-symbols-outlined text-body-lg">
              generating_tokens
            </span>
            <span className="tnum">
              {profile.neuralTokenUsed.toLocaleString('id-ID')} /{' '}
              {profile.neuralTokenQuota.toLocaleString('id-ID')} Kuota Neural
            </span>
          </div>
        </div>
      </header>

      {/* 2. Section: Pilih Master Suara */}
      <section className="flex flex-col gap-space-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-space-xs">
            <span className="material-symbols-outlined text-primary text-title-md">
              mic
            </span>
            <h2 className="font-title-md text-title-md text-on-surface">
              1. Pilih Master Suara
            </h2>
          </div>
          <span className="font-label-sm text-label-sm text-on-surface-variant">
            {voices.length} Model Aktif Siap Pakai
          </span>
        </div>

        {voices.length === 0 ? (
          <div className="rounded-xl bg-surface-container-low border border-dashed border-outline-variant/30 p-space-lg flex flex-col sm:flex-row items-center justify-between gap-space-md">
            <div className="flex items-center gap-space-md">
              <div className="w-11 h-11 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md">
                  mic
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-title-md text-title-md text-on-surface">
                  Belum Ada Master Suara di Akun Anda
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Buat master suara terlebih dahulu agar bisa digunakan untuk menghasilkan voice over.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('buat-master-suara')}
              className="px-space-lg py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg shrink-0"
            >
              Buat Master Suara
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
          {voices.map((voice, idx) => {
            const isSelected = selectedVoice?.id === voice.id;
            const previewId = `studio-voice-${voice.id}`;
            const isPreviewPlaying = playingId === previewId;

            return (
              <div
                key={voice.id}
                role="button"
                tabIndex={0}
                onClick={() =>
                  setStudioParams((prev) => ({ ...prev, voiceId: voice.id }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setStudioParams((prev) => ({ ...prev, voiceId: voice.id }));
                  }
                }}
                className={`cursor-pointer rounded-xl p-space-md relative flex flex-col justify-between gap-space-md transition-all duration-200 border ${
                  isSelected
                    ? 'shadow-[0_0_24px_-4px_rgba(124,58,237,0.35)] bg-gradient-to-b from-primary-container/20 to-surface-container border-primary-container/60'
                    : 'bg-surface-container-low hover:bg-surface-container border-outline-variant/15'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-space-md min-w-0">
                    <div className="relative shrink-0">
                      <SafeImage
                        src={voice.avatarUrl}
                        alt={voice.name}
                        fallbackLabel={voice.name}
                        className="w-12 h-12 rounded-full object-cover"
                      />
                      <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-tertiary ring-2 ring-surface-container" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-space-xs">
                        <span className="font-title-md text-title-md text-on-surface truncate">
                          {voice.name}
                        </span>
                        {idx === 0 && (
                          <span className="material-symbols-outlined text-body-sm text-primary">
                            verified
                          </span>
                        )}
                      </div>
                      <span className="font-label-sm text-label-sm text-on-surface-variant truncate">
                        {voice.categoryLabel}
                      </span>
                    </div>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-primary-container text-on-primary'
                        : 'bg-surface-container-high text-transparent'
                    }`}
                  >
                    <span className="material-symbols-outlined text-body-sm">
                      check
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-space-xs">
                  <div className="flex items-center gap-space-xs flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full font-label-sm text-label-sm ${
                        voice.externalVoiceId ||
                        (getCustomVoiceServerUrl() && voice.audioUrl)
                          ? 'bg-tertiary/15 text-tertiary'
                          : idx === 0
                          ? 'bg-primary-container/30 text-primary'
                          : 'bg-surface-container-high text-on-surface-variant'
                      }`}
                    >
                      {voice.externalVoiceId ||
                      (getCustomVoiceServerUrl() && voice.audioUrl)
                        ? 'AI Clone Aktif'
                        : voice.badges[1] || 'Sampel Tersimpan'}
                    </span>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      {voice.audioUrl ? 'MP3 Siap' : '48kHz Master'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      stopResultPlayer();
                      playSample(previewId, voice.sampleText, {
                        rate: voice.ratePreset,
                        pitch: voice.pitchPreset,
                        gender: voice.gender,
                        audioUrl: voice.audioUrl,
                        storageBucket: 'voice-samples',
                        durationSec: voice.sampleDurationSec,
                      });
                    }}
                    className={`flex items-center gap-1 px-space-sm py-1 rounded-lg text-label-sm font-label-sm transition-colors ${
                      isPreviewPlaying
                        ? 'bg-tertiary text-on-tertiary'
                        : 'bg-surface-container-high hover:bg-surface-bright text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-body-md ${
                        isPreviewPlaying ? 'text-on-tertiary' : 'text-primary'
                      }`}
                    >
                      {isPreviewPlaying ? 'pause' : 'play_arrow'}
                    </span>
                    <span className="tnum">{voice.sampleDurationLabel}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        )}

        {selectedVoice &&
          getCustomVoiceServerUrl() &&
          selectedVoice.audioUrl && (
            <div className="rounded-xl border border-tertiary/30 bg-tertiary/10 px-space-md py-space-sm flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
              <div className="flex items-start sm:items-center gap-space-sm">
                <span className="material-symbols-outlined text-tertiary text-title-md shrink-0">
                  check_circle
                </span>
                <p className="font-body-sm text-body-sm text-on-surface">
                  Server Kloning Gratis aktif — naskah di bawah akan langsung dibacakan memakai file MP3 master <strong>"{selectedVoice.name}"</strong> Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('pengaturan')}
                className="shrink-0 px-space-md py-space-xs rounded-xl border border-tertiary/40 text-tertiary font-label-sm text-label-sm hover:bg-tertiary/10 transition-colors"
              >
                Kelola Server
              </button>
            </div>
          )}

        {selectedVoice &&
          !selectedVoice.externalVoiceId &&
          !(getCustomVoiceServerUrl() && selectedVoice.audioUrl) && (
          <div className="rounded-xl border border-primary/25 bg-surface-container-low px-space-md py-space-sm flex flex-col gap-space-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
              <div className="flex items-start sm:items-center gap-space-sm">
                <span className="material-symbols-outlined text-primary text-title-md shrink-0">
                  graphic_eq
                </span>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {getVoiceCloneApiKey()
                    ? selectedVoice.audioUrl
                      ? `Master "${selectedVoice.name}" sudah memiliki file MP3 di Supabase. Gunakan Server Kloning Gratis (Pengaturan), tombol Pilih Suara ElevenLabs, atau ElevenLabs Starter.`
                      : `Unggah sampel MP3 di menu Buat Master Suara atau tautkan Voice ID dari akun ElevenLabs Anda.`
                    : 'Mode saat ini memakai Preview Browser TTS. Atur Server Kloning Gratis (PC/Colab) atau API Key ElevenLabs di Pengaturan.'}
                </p>
              </div>
              <div className="flex items-center gap-space-xs shrink-0 flex-wrap">
                {getVoiceCloneApiKey() ? (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate('pengaturan')}
                      className="px-space-md py-space-xs rounded-xl bg-tertiary/15 text-tertiary font-label-md text-label-md hover:bg-tertiary/25 transition-colors"
                    >
                      Server Gratis
                    </button>
                    {selectedVoice.audioUrl && (
                      <button
                        type="button"
                        disabled={isCloningExisting}
                        onClick={handleCloneSelectedVoice}
                        className="px-space-md py-space-xs rounded-xl bg-gradient-to-r from-primary to-primary-container text-on-primary font-label-md text-label-md hover:opacity-95 disabled:opacity-60 transition-opacity"
                      >
                        {isCloningExisting
                          ? 'Mengkloning...'
                          : 'Aktifkan Kloning ElevenLabs'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowManualVoiceId((v) => !v)}
                      className="px-space-md py-space-xs rounded-xl border border-outline-variant/30 text-on-surface-variant hover:text-on-surface font-label-sm text-label-sm transition-colors"
                    >
                      {showManualVoiceId ? 'Tutup' : 'Pilih / Tempel Voice ID'}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('pengaturan')}
                    className="px-space-md py-space-xs rounded-xl border border-primary/40 text-primary font-label-md text-label-md hover:bg-primary/10 transition-colors"
                  >
                    Atur Server Gratis / API Key
                  </button>
                )}
              </div>
            </div>

            {getVoiceCloneApiKey() && showManualVoiceId && (
              <div className="flex flex-col gap-space-sm pt-space-xs border-t border-outline-variant/15">
                <div className="flex flex-col sm:flex-row gap-space-xs">
                  <input
                    type="text"
                    value={manualVoiceIdInput}
                    onChange={(e) => setManualVoiceIdInput(e.target.value)}
                    placeholder="Tempel Voice ID dari elevenlabs.io (contoh: JBFqnCBsd6RMkjVDRZzb)"
                    className="flex-1 rounded-xl bg-surface-container border border-outline-variant/25 px-space-md py-space-xs font-body-sm text-body-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    disabled={isCloningExisting}
                    onClick={() => handleLinkManualVoiceId()}
                    className="px-space-md py-space-xs rounded-xl bg-primary-container text-on-primary-container font-label-md text-label-md hover:opacity-95 disabled:opacity-60 transition-opacity shrink-0"
                  >
                    Simpan Voice ID
                  </button>
                  <button
                    type="button"
                    disabled={loadingElVoices}
                    onClick={handleLoadElevenLabsVoices}
                    className="px-space-md py-space-xs rounded-xl border border-primary/40 text-primary font-label-sm text-label-sm hover:bg-primary/10 disabled:opacity-60 transition-colors shrink-0"
                  >
                    {loadingElVoices ? 'Memuat...' : 'Pilih Suara ElevenLabs'}
                  </button>
                </div>

                {elVoicesList.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {elVoicesList.slice(0, 12).map((ev) => (
                      <button
                        key={ev.voiceId}
                        type="button"
                        disabled={isCloningExisting}
                        onClick={() => handleLinkManualVoiceId(ev.voiceId)}
                        className="px-2.5 py-1 rounded-lg bg-surface-container hover:bg-primary-container hover:text-on-primary-container text-on-surface text-label-sm font-label-sm border border-outline-variant/20 transition-colors"
                        title={`Tautkan suara ${ev.name} (${ev.voiceId})`}
                      >
                        {ev.name} • {ev.category}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Workflow Grid: Input Script (Left) & Voice Parameters (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
        {/* LEFT COLUMN (7 cols) */}
        <section className="lg:col-span-7 flex flex-col gap-space-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-space-xs">
              <span className="material-symbols-outlined text-primary text-title-md">
                description
              </span>
              <h2 className="font-title-md text-title-md text-on-surface">
                2. Masukkan Naskah
              </h2>
            </div>
            <div className="flex items-center gap-space-xs">
              <button
                type="button"
                onClick={() => {
                  setStudioParams((p) => ({
                    ...p,
                    script:
                      'Selamat datang di Pengadilan Agama Lumajang. Kami siap memberikan pelayanan terbaik, transparan, dan akuntabel kepada seluruh masyarakat.',
                  }));
                }}
                className="px-space-sm py-1 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface font-label-sm text-label-sm transition-colors"
              >
                Sisipkan Contoh
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudioParams((p) => ({ ...p, script: '' }));
                  textareaRef.current?.focus();
                }}
                className="px-space-sm py-1 rounded-lg bg-surface-container-high hover:bg-error/20 text-on-surface-variant hover:text-error font-label-sm text-label-sm transition-colors"
              >
                Bersihkan
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-space-xs bg-surface-container-low p-space-md rounded-xl border border-outline-variant/15">
            {/* SSML Quick Shorteners */}
            <div className="flex flex-wrap items-center gap-space-xs pb-space-xs">
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                Sisipkan Penanda:
              </span>
              {[
                { label: '+ Jeda 0.5s', tag: '[jeda:0.5s]' },
                { label: '+ Jeda 1.0s', tag: '[jeda:1.0s]' },
                { label: '+ Tarik Napas', tag: '[napas]' },
                { label: '+ Tekanan Kata', tag: '[tekanan]' },
              ].map((chip) => (
                <button
                  key={chip.tag}
                  type="button"
                  onClick={() => insertMarker(chip.tag)}
                  className="px-space-sm py-0.5 rounded-full bg-surface-container-high hover:bg-primary-container hover:text-on-primary-container text-on-surface-variant text-label-sm font-label-sm transition-colors"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Textarea */}
            <textarea
              ref={textareaRef}
              rows={8}
              value={studioParams.script}
              onChange={(e) =>
                setStudioParams((p) => ({ ...p, script: e.target.value }))
              }
              placeholder="Ketik atau tempelkan naskah Anda di sini..."
              className="w-full bg-surface-container text-on-surface placeholder:text-outline p-space-md rounded-xl font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container resize-y transition-all leading-relaxed"
            />

            {/* Counters & Stats */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-space-xs text-on-surface-variant font-label-sm text-label-sm">
              <div className="flex items-center gap-space-sm tnum">
                <span className="text-on-surface">{chars} karakter</span>
                <span>•</span>
                <span className="text-on-surface">{words} kata</span>
                <span>•</span>
                <span className="text-tertiary font-label-md text-label-md">
                  Perkiraan: ~{estSec} detik
                </span>
              </div>
              <div className="flex items-center gap-space-xs">
                <span className="material-symbols-outlined text-body-sm text-primary">
                  auto_fix_high
                </span>
                <span>Tata Bahasa Indonesia Sesuai KBBI</span>
              </div>
            </div>
          </div>

          {/* Primary Action Button */}
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerate}
            className="w-full py-space-md px-space-xl rounded-xl bg-gradient-to-r from-primary-container via-primary-container to-secondary-container text-white hover:opacity-95 active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-space-sm shadow-[0_8px_30px_rgba(124,58,237,0.4)] disabled:opacity-70"
          >
            <span
              className={`material-symbols-outlined text-headline-sm ${
                isGenerating ? 'animate-spin' : ''
              }`}
            >
              {isGenerating ? 'progress_activity' : 'bolt'}
            </span>
            <span className="font-headline-sm text-headline-sm text-white">
              {isGenerating
                ? 'Mensintesis Audio Neural...'
                : 'Hasilkan Voice Over'}
            </span>
          </button>
        </section>

        {/* RIGHT COLUMN (5 cols): Parameter Karakter Suara */}
        <section className="lg:col-span-5 flex flex-col gap-space-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-space-xs">
              <span className="material-symbols-outlined text-primary text-title-md">
                tune
              </span>
              <h2 className="font-title-md text-title-md text-on-surface">
                3. Pengaturan Karakter Suara
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                setStudioParams((p) => ({
                  ...p,
                  speed: 1.0,
                  pitch: 0,
                  depth: 3,
                  emotion: 'formal',
                  denoise: true,
                  normalize: true,
                }))
              }
              className="text-on-surface-variant hover:text-primary font-label-sm text-label-sm transition-colors"
            >
              Reset Default
            </button>
          </div>

          <div className="bg-surface-container-low p-space-md rounded-xl flex flex-col gap-space-md border border-outline-variant/15">
            {/* Slider 1: Kecepatan Bicara */}
            <div className="flex flex-col gap-space-xs">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="slider-speed"
                  className="font-label-md text-label-md text-on-surface flex items-center gap-space-xs"
                >
                  <span>Kecepatan Bicara</span>
                  <span className="text-on-surface-variant font-body-sm text-body-sm">
                    (Tempo)
                  </span>
                </label>
                <span className="font-label-md text-label-md text-primary bg-primary-container/20 px-2 py-0.5 rounded tnum">
                  {studioParams.speed.toFixed(2)}x
                  {studioParams.speed === 1.0 ? ' (Normal)' : ''}
                </span>
              </div>
              <input
                id="slider-speed"
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={studioParams.speed}
                onChange={(e) =>
                  setStudioParams((p) => ({
                    ...p,
                    speed: parseFloat(e.target.value),
                  }))
                }
                className="w-full vox-slider bg-surface-container cursor-pointer"
              />
              <div className="flex justify-between text-on-surface-variant font-label-sm text-label-sm">
                <span>0.5x Santai</span>
                <span>1.0x Normal</span>
                <span>2.0x Kilat</span>
              </div>
            </div>

            {/* Slider 2: Intonasi */}
            <div className="flex flex-col gap-space-xs">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="slider-pitch"
                  className="font-label-md text-label-md text-on-surface flex items-center gap-space-xs"
                >
                  <span>Intonasi</span>
                  <span className="text-on-surface-variant font-body-sm text-body-sm">
                    (Pitch &amp; Melody)
                  </span>
                </label>
                <span className="font-label-md text-label-md text-primary bg-primary-container/20 px-2 py-0.5 rounded tnum">
                  {studioParams.pitch === 0
                    ? 'Alami (+0%)'
                    : studioParams.pitch > 0
                    ? `+${studioParams.pitch}% Tinggi`
                    : `${studioParams.pitch}% Rendah`}
                </span>
              </div>
              <input
                id="slider-pitch"
                type="range"
                min={-20}
                max={20}
                step={1}
                value={studioParams.pitch}
                onChange={(e) =>
                  setStudioParams((p) => ({
                    ...p,
                    pitch: parseInt(e.target.value, 10),
                  }))
                }
                className="w-full vox-slider bg-surface-container cursor-pointer"
              />
              <div className="flex justify-between text-on-surface-variant font-label-sm text-label-sm">
                <span>Rata Formal</span>
                <span>Dinamis Alami</span>
                <span>Ekspresif Tinggi</span>
              </div>
            </div>

            {/* Slider 3: Kedalaman Nada */}
            <div className="flex flex-col gap-space-xs">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="slider-depth"
                  className="font-label-md text-label-md text-on-surface flex items-center gap-space-xs"
                >
                  <span>Kedalaman Nada</span>
                  <span className="text-on-surface-variant font-body-sm text-body-sm">
                    (Tinggi-Rendah)
                  </span>
                </label>
                <span className="font-label-md text-label-md text-tertiary bg-tertiary-container/30 px-2 py-0.5 rounded">
                  {DEPTH_LABELS[studioParams.depth - 1]}
                </span>
              </div>
              <input
                id="slider-depth"
                type="range"
                min={1}
                max={5}
                step={1}
                value={studioParams.depth}
                onChange={(e) =>
                  setStudioParams((p) => ({
                    ...p,
                    depth: parseInt(e.target.value, 10),
                  }))
                }
                className="w-full vox-slider vox-slider-cyan bg-surface-container cursor-pointer"
              />
              <div className="flex justify-between text-on-surface-variant font-label-sm text-label-sm">
                <span>Treble Jernih</span>
                <span>Netral</span>
                <span>Sub-Bass Berat</span>
              </div>
            </div>

            {/* Emotion / Style Chips */}
            <div className="flex flex-col gap-space-xs pt-space-xs">
              <span className="font-label-md text-label-md text-on-surface">
                Ekspresi &amp; Gaya Suara
              </span>
              <div className="grid grid-cols-2 gap-space-xs">
                {EMOTION_OPTIONS.map((opt) => {
                  const active = studioParams.emotion === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setStudioParams((p) => ({ ...p, emotion: opt.value }))
                      }
                      className={`px-space-sm py-2 rounded-xl font-label-md text-label-md text-left flex items-center justify-between transition-all ${
                        active
                          ? 'bg-primary-container text-on-primary-container shadow-[0_2px_12px_rgba(124,58,237,0.3)]'
                          : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      <span
                        className={`material-symbols-outlined text-body-sm ${
                          active ? 'opacity-100' : 'opacity-0'
                        }`}
                      >
                        check
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Post-processing Toggles */}
            <div className="pt-space-xs flex flex-col gap-space-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container">
                <div className="flex items-center gap-space-xs">
                  <span className="material-symbols-outlined text-body-lg text-primary">
                    noise_control_off
                  </span>
                  <div className="flex flex-col">
                    <span className="font-label-md text-label-md text-on-surface">
                      Pembersih Derau Latar AI
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">
                      Hilangkan desis &amp; pantulan mikro
                    </span>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={studioParams.denoise}
                    onChange={(e) =>
                      setStudioParams((p) => ({
                        ...p,
                        denoise: e.target.checked,
                      }))
                    }
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-surface-container-highest rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-container" />
                </label>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container">
                <div className="flex items-center gap-space-xs">
                  <span className="material-symbols-outlined text-body-lg text-tertiary">
                    volume_up
                  </span>
                  <div className="flex flex-col">
                    <span className="font-label-md text-label-md text-on-surface">
                      Normalisasi Kenyaringan
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">
                      Standar industri siaran -14 LUFS
                    </span>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={studioParams.normalize}
                    onChange={(e) =>
                      setStudioParams((p) => ({
                        ...p,
                        normalize: e.target.checked,
                      }))
                    }
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-surface-container-highest rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-tertiary-container" />
                </label>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 4. Section: Hasil Suara & Audio Player */}
      {hasGenerated && (
        <section
          ref={resultSectionRef}
          className="flex flex-col gap-space-md pt-space-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-space-xs">
              <span className="material-symbols-outlined text-primary text-title-md">
                graphic_eq
              </span>
              <h2 className="font-title-md text-title-md text-on-surface">
                4. Hasil Suara
              </h2>
            </div>
            <div className="flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-tertiary-container/30 text-tertiary font-label-sm text-label-sm">
              <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
              <span>Generasi Berhasil • {generatedAtLabel}</span>
            </div>
          </div>

          <div className="bg-surface-container-low rounded-xl p-space-lg flex flex-col gap-space-lg shadow-xl relative border border-outline-variant/15">
            <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />

            {/* Upper Bar: Meta info & badges */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-space-md">
              <div className="flex items-center gap-space-sm min-w-0">
                <div className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-primary shrink-0">
                  <span className="material-symbols-outlined text-title-md">
                    audio_file
                  </span>
                </div>
                <div className="flex flex-col min-w-0">
                  <input
                    type="text"
                    value={resultTitle}
                    onChange={(e) => setResultTitle(e.target.value)}
                    aria-label="Nama Berkas Hasil"
                    className="font-title-md text-title-md text-on-surface bg-transparent border-b border-transparent focus:border-primary-container focus:outline-none truncate"
                  />
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Pengisi Suara:{' '}
                    <span className="text-on-surface font-label-md text-label-md">
                      {selectedVoice?.name}
                    </span>{' '}
                    • Dibuat: {generatedAtLabel}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-space-xs">
                <span className="px-space-sm py-1 rounded-lg bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
                  WAV Lossless
                </span>
                <span className="px-space-sm py-1 rounded-lg bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
                  48,000 Hz
                </span>
                <span className="px-space-sm py-1 rounded-lg bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
                  24-Bit Stereo
                </span>
              </div>
            </div>

            {/* Waveform Visualizer Component */}
            <div className="relative z-10 flex flex-col gap-space-xs bg-surface-container rounded-xl p-space-md">
              <div className="flex items-center justify-between font-label-sm text-label-sm text-on-surface-variant">
                <span className="text-tertiary tnum">
                  {formatTimecode(currentSec)}
                </span>
                <span className="font-label-sm text-label-sm text-primary tracking-wider uppercase text-center">
                  Visualisasi Spektrogram Neural
                </span>
                <span className="tnum">{formatTimecode(resultDurationSec)}</span>
              </div>

              {/* Interactive Bars Waveform (click to scrub) */}
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickRatio = Math.min(
                    1,
                    Math.max(0, (e.clientX - rect.left) / rect.width)
                  );
                  seekResultTo(Math.round(clickRatio * resultDurationSec * 10) / 10);
                }}
                className="relative w-full h-24 flex items-center justify-between gap-[2px] sm:gap-[3px] py-space-xs cursor-pointer"
                title="Klik untuk memindahkan posisi putar"
              >
                {resultWaveform.map((h, i) => {
                  const barProgress = i / resultWaveform.length;
                  const played = barProgress <= progressRatio;
                  return (
                    <div
                      key={i}
                      style={{ height: `${h}%` }}
                      className={`flex-1 max-w-[6px] rounded-full transition-colors ${
                        played
                          ? 'bg-gradient-to-t from-primary-container via-secondary to-tertiary'
                          : 'bg-surface-container-highest'
                      }`}
                    />
                  );
                })}

                {/* Playhead marker */}
                <div
                  style={{ left: `${progressRatio * 100}%` }}
                  className="absolute top-0 bottom-0 w-0.5 bg-on-surface shadow-[0_0_10px_#fff] z-10 pointer-events-none transition-all duration-150"
                >
                  <span className="absolute -top-1.5 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-on-surface" />
                </div>
              </div>
            </div>

            {/* Player Controls & Action Buttons */}
            <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-space-md">
              <div className="flex items-center gap-space-sm sm:gap-space-md w-full sm:w-auto">
                <button
                  type="button"
                  onClick={toggleResultPlay}
                  className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-[0_4px_16px_rgba(210,187,255,0.3)] hover:scale-105 active:scale-95 transition-all shrink-0"
                  aria-label={isResultPlaying ? 'Jeda Audio' : 'Putar Audio'}
                >
                  <span
                    className="material-symbols-outlined text-headline-sm"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {isResultPlaying ? 'pause' : 'play_arrow'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => seekResultTo(currentSec - 5)}
                  className="text-on-surface-variant hover:text-on-surface transition-colors p-space-xs"
                  title="Mundur 5 detik"
                >
                  <span className="material-symbols-outlined text-title-md">
                    replay_5
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => seekResultTo(currentSec + 5)}
                  className="text-on-surface-variant hover:text-on-surface transition-colors p-space-xs"
                  title="Maju 5 detik"
                >
                  <span className="material-symbols-outlined text-title-md">
                    forward_5
                  </span>
                </button>

                {/* Volume Slider */}
                <div className="hidden md:flex items-center gap-space-xs pl-space-xs">
                  <span className="material-symbols-outlined text-title-md text-on-surface-variant">
                    volume_up
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={volume}
                    onChange={(e) => setVolume(parseInt(e.target.value, 10))}
                    className="w-20 h-1 bg-surface-container-highest rounded appearance-none accent-primary cursor-pointer"
                    aria-label="Volume"
                  />
                </div>
              </div>

              {/* Export & Save Actions */}
              <div className="flex flex-wrap items-center gap-space-sm w-full sm:w-auto justify-end">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    if (savedFlag) {
                      navigate('riwayat-hasil');
                    } else {
                      handleSaveToHistory('WAV');
                    }
                  }}
                  className={`flex-1 sm:flex-none flex items-center justify-center gap-space-xs px-space-lg py-2.5 rounded-xl font-label-lg text-label-lg transition-colors disabled:opacity-60 ${
                    savedFlag
                      ? 'bg-tertiary-container/30 text-tertiary border border-tertiary/40'
                      : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-title-md ${
                      isSaving ? 'animate-spin' : ''
                    }`}
                  >
                    {isSaving
                      ? 'progress_activity'
                      : savedFlag
                      ? 'inventory_2'
                      : 'bookmark'}
                  </span>
                  <span>
                    {isSaving
                      ? 'Menyimpan...'
                      : savedFlag
                      ? 'Lihat di Riwayat'
                      : 'Simpan Hasil'}
                  </span>
                </button>

                {/* Download Split Button with WAV / MP3 Menu */}
                <div className="relative flex-1 sm:flex-none flex items-center">
                  <button
                    type="button"
                    onClick={() => handleDownload('WAV')}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-space-xs px-space-lg py-2.5 rounded-l-xl bg-secondary-container text-on-secondary-container hover:brightness-110 font-label-lg text-label-lg transition-all shadow-[0_4px_16px_rgba(5,102,217,0.35)]"
                  >
                    <span className="material-symbols-outlined text-title-md">
                      download
                    </span>
                    <span>Unduh Audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDownloadMenuOpen((o) => !o)}
                    aria-label="Pilih Format Unduhan"
                    className="px-2.5 py-2.5 rounded-r-xl bg-secondary-container border-l border-white/15 text-on-secondary-container hover:brightness-110 transition-all"
                  >
                    <span className="material-symbols-outlined text-title-md">
                      arrow_drop_down
                    </span>
                  </button>

                  {downloadMenuOpen && (
                    <div className="absolute right-0 bottom-full mb-2 w-52 rounded-xl bg-surface-container-high border border-outline-variant/30 shadow-2xl p-1.5 z-40 flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => handleDownload('WAV')}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-primary-container hover:text-on-primary-container text-on-surface text-label-md flex items-center justify-between"
                      >
                        <span>Unduh WAV (48kHz)</span>
                        <span className="text-[10px] text-tertiary">Lossless</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload('MP3')}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-primary-container hover:text-on-primary-container text-on-surface text-label-md flex items-center justify-between"
                      >
                        <span>Unduh MP3 (320kbps)</span>
                        <span className="text-[10px] text-secondary">Ringan</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
