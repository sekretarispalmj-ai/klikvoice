import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useVoxMaster } from '../context/VoxMasterContext';
import { SafeImage } from '../components/SafeImage';
import {
  BUCKET_OUTPUTS,
  formatSupabaseError,
  resolveSignedAudioUrl,
} from '../lib/supabaseService';
import {
  formatTimecode,
  speakPreviewText,
  stopSpeechPreview,
  triggerAudioDownload,
} from '../utils/audioEngine';

const ITEMS_PER_PAGE = 3;

export const RiwayatHasilPage: React.FC = () => {
  const {
    history,
    voices,
    profile,
    totalStorageGb,
    useVoiceInStudio,
    deleteHistoryItem,
    showToast,
  } = useVoxMaster();

  const [search, setSearch] = useState('');
  const [voiceFilter, setVoiceFilter] = useState<string>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | 'WAV' | 'MP3'>('all');
  const [page, setPage] = useState(1);

  // Active card player state
  const [activePlayId, setActivePlayId] = useState<string | null>(null);
  const [playProgressMap, setPlayProgressMap] = useState<Record<string, number>>(
    {}
  );
  const [speedMap, setSpeedMap] = useState<Record<string, number>>({});
  const [openDownloadId, setOpenDownloadId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playSessionRef = useRef(0);

  useEffect(() => {
    return () => {
      playSessionRef.current += 1;
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      stopSpeechPreview();
    };
  }, []);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      if (voiceFilter !== 'all' && item.voiceId !== voiceFilter) return false;
      if (formatFilter !== 'all' && item.format !== formatFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.voiceName.toLowerCase().includes(q) ||
        item.script.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [history, search, voiceFilter, formatFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = filteredHistory.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const quotaGb = profile.storageQuotaGb || 10;
  const storagePercent = Math.min(100, Math.round((totalStorageGb / quotaGb) * 100));
  const remainingGb = Math.max(0, Number((quotaGb - totalStorageGb).toFixed(2)));

  const stopCardPlayback = () => {
    playSessionRef.current += 1;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    stopSpeechPreview();
    setActivePlayId(null);
  };

  const toggleCardPlay = async (itemId: string) => {
    const item = history.find((h) => h.id === itemId);
    if (!item) return;

    if (activePlayId === itemId) {
      stopCardPlayback();
      return;
    }

    stopCardPlayback();
    const session = playSessionRef.current;
    setActivePlayId(itemId);
    const speed = speedMap[itemId] ?? 1.0;
    const voiceObj = voices.find((v) => v.id === item.voiceId);

    const signedUrl = item.audioUrl
      ? await resolveSignedAudioUrl(BUCKET_OUTPUTS, item.audioUrl)
      : undefined;

    if (session !== playSessionRef.current) return;

    if (signedUrl) {
      const audio = new Audio(signedUrl);
      audio.playbackRate = speed;
      audioRef.current = audio;
      audio.ontimeupdate = () => {
        setPlayProgressMap((prev) => ({ ...prev, [itemId]: audio.currentTime }));
      };
      audio.onended = () => {
        audioRef.current = null;
        setActivePlayId(null);
        setPlayProgressMap((prev) => ({ ...prev, [itemId]: 0 }));
      };
      audio.onerror = () => {
        audioRef.current = null;
        setActivePlayId(null);
      };
      audio.play().catch((err) => {
        console.error('History playback error:', err);
        audioRef.current = null;
        setActivePlayId(null);
      });
      return;
    }

    speakPreviewText(item.script, {
      rate: speed,
      pitch: voiceObj?.pitchPreset ?? 1.0,
      gender: voiceObj?.gender,
      onEnd: () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setActivePlayId(null);
      },
    });

    timerRef.current = window.setInterval(() => {
      setPlayProgressMap((prev) => {
        const cur = prev[itemId] ?? 0;
        const next = cur + speed;
        if (next >= item.durationSec) {
          stopCardPlayback();
          return { ...prev, [itemId]: 0 };
        }
        return { ...prev, [itemId]: next };
      });
    }, 1000);
  };

  const cycleSpeed = (itemId: string) => {
    const options = [1.0, 1.25, 1.5, 0.75];
    const current = speedMap[itemId] ?? 1.0;
    const next = options[(options.indexOf(current) + 1) % options.length];
    setSpeedMap((prev) => ({ ...prev, [itemId]: next }));
    if (activePlayId === itemId && audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  const handleDownloadHistoryItem = async (
    item: (typeof history)[number],
    format: 'WAV' | 'MP3',
    voiceObj: (typeof voices)[number] | undefined
  ) => {
    setOpenDownloadId(null);
    const resolvedUrl = await resolveSignedAudioUrl(BUCKET_OUTPUTS, item.audioUrl);
    triggerAudioDownload(
      item.title,
      format,
      voiceObj,
      Math.min(8, item.durationSec),
      resolvedUrl
    );
    showToast(`Mengunduh ${item.title} (${format})...`);
  };

  return (
    <div className="relative w-full overflow-hidden px-4 py-6 sm:p-margin flex flex-col gap-space-xl max-w-7xl mx-auto">
      {/* Ambient glows */}
      <div className="pointer-events-none absolute -top-40 right-1/4 w-96 h-96 bg-primary-container/10 rounded-full blur-3xl" />
      <div className="pointer-events-none absolute top-48 right-10 w-80 h-80 bg-secondary-container/10 rounded-full blur-3xl" />

      {/* Header Section */}
      <div className="relative flex flex-col gap-space-lg">
        <div className="flex flex-col gap-space-xs">
          <div className="inline-flex items-center gap-space-xs px-space-sm py-space-xs rounded-full bg-surface-container-high w-fit">
            <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-pulse" />
            <span className="font-label-sm text-label-sm text-primary tracking-widest uppercase">
              ARSIP PRODUKSI NEURAL • PENYIMPANAN CLOUD 48KHZ
            </span>
          </div>
          <h1 className="font-headline-lg-mobile sm:font-headline-lg sm:text-headline-lg text-on-surface tracking-tight mt-space-xs">
            Riwayat Hasil
          </h1>
          <p className="font-body-md sm:font-body-lg sm:text-body-lg text-on-surface-variant max-w-3xl">
            Semua hasil voice over Anda tersimpan di sini. Dengarkan kembali pratinjau audio, periksa spesifikasi berkas, atau unduh ulang kapan saja.
          </p>
        </div>

        {/* Quick Metrics Bento Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
          {/* Metric 1 */}
          <div className="relative p-space-md rounded-xl bg-surface-container-low shadow-sm flex items-center justify-between overflow-hidden border border-outline-variant/15">
            <div className="flex flex-col">
              <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                Total Produksi
              </span>
              <div className="flex items-baseline gap-space-xs mt-space-xs">
                <span className="font-headline-md text-headline-md text-on-surface tnum">
                  {history.length}
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Berkas Tersimpan
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-headline-sm">
                folder_open
              </span>
            </div>
          </div>

          {/* Metric 2 */}
          <div className="relative p-space-md rounded-xl bg-surface-container-low shadow-sm flex flex-col justify-between overflow-hidden border border-outline-variant/15">
            <div className="flex items-center justify-between">
              <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                Kuota Cloud Audio
              </span>
              <span className="font-label-sm text-label-sm text-tertiary font-medium tnum">
                {storagePercent}% Terpakai
              </span>
            </div>
            <div className="flex items-baseline justify-between mt-space-xs">
              <div className="flex items-baseline gap-space-xs tnum">
                <span className="font-headline-md text-headline-md text-on-surface">
                  {totalStorageGb}
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  / {quotaGb} GB
                </span>
              </div>
              <span className="font-label-sm text-label-sm text-on-surface-variant tnum">
                {remainingGb} GB Sisa
              </span>
            </div>
            <div className="w-full bg-surface-container-highest rounded-full h-1.5 mt-space-sm overflow-hidden">
              <div
                className="bg-gradient-to-r from-primary to-secondary h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${storagePercent}%` }}
              />
            </div>
          </div>

          {/* Metric 3 */}
          <div className="relative p-space-md rounded-xl bg-surface-container-low shadow-sm flex items-center justify-between overflow-hidden border border-outline-variant/15">
            <div className="flex flex-col">
              <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                Kualitas Standar
              </span>
              <div className="flex items-baseline gap-space-xs mt-space-xs">
                <span className="font-headline-md text-headline-md text-on-surface">
                  Broadcast 48kHz
                </span>
              </div>
              <span className="font-body-sm text-body-sm text-primary">
                32-Bit Floating Point Engine
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-secondary">
              <span className="material-symbols-outlined text-headline-sm">
                equalizer
              </span>
            </div>
          </div>
        </div>

        {/* Search & Filters Container */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-space-md bg-surface-container-low p-space-md rounded-xl border border-outline-variant/15">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-space-md top-1/2 -translate-y-1/2 text-on-surface-variant text-title-md">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari riwayat audio, nama proyek, atau master suara..."
              className="w-full h-11 pl-11 pr-space-md bg-surface-container rounded-xl font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-high transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-space-xs">
            <button
              type="button"
              onClick={() => {
                setVoiceFilter('all');
                setPage(1);
              }}
              className={`px-space-md py-1.5 rounded-xl font-label-md text-label-md transition-all ${
                voiceFilter === 'all'
                  ? 'bg-primary-container text-on-primary-container shadow-[0_2px_12px_rgba(124,58,237,0.3)]'
                  : 'bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
              }`}
            >
              Semua ({history.length})
            </button>
            {voices.slice(0, 3).map((v) => {
              const count = history.filter((h) => h.voiceId === v.id).length;
              const active = voiceFilter === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setVoiceFilter(v.id);
                    setPage(1);
                  }}
                  className={`px-space-md py-1.5 rounded-xl font-label-md text-label-md transition-all ${
                    active
                      ? 'bg-primary-container text-on-primary-container shadow-[0_2px_12px_rgba(124,58,237,0.3)]'
                      : 'bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  {v.name} ({count})
                </button>
              );
            })}

            <span className="hidden xl:block w-px h-6 bg-surface-container-highest mx-space-xs" />

            <button
              type="button"
              onClick={() => {
                setFormatFilter((f) => (f === 'WAV' ? 'all' : 'WAV'));
                setPage(1);
              }}
              className={`px-space-sm py-1.5 rounded-xl font-label-sm text-label-sm flex items-center gap-space-xs transition-all ${
                formatFilter === 'WAV'
                  ? 'bg-tertiary-container text-on-tertiary-container'
                  : 'bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-label-md">
                music_note
              </span>
              <span>WAV Lossless</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFormatFilter((f) => (f === 'MP3' ? 'all' : 'MP3'));
                setPage(1);
              }}
              className={`px-space-sm py-1.5 rounded-xl font-label-sm text-label-sm flex items-center gap-space-xs transition-all ${
                formatFilter === 'MP3'
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-label-md">
                audio_file
              </span>
              <span>MP3 320kbps</span>
            </button>
          </div>
        </div>
      </div>

      {/* Output Audio Cards Grid */}
      {pagedItems.length === 0 ? (
        <div className="p-space-xl rounded-xl bg-surface-container-low border border-outline-variant/15 text-center flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-display-lg text-outline">
            search_off
          </span>
          <p className="font-title-md text-on-surface">
            Tidak ada riwayat voice over yang cocok
          </p>
          <p className="font-body-sm text-on-surface-variant">
            Coba ubah kata kunci pencarian atau filter format/suara.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-space-lg">
          {pagedItems.map((item) => {
            const isPlaying = activePlayId === item.id;
            const curSec = playProgressMap[item.id] ?? 0;
            const speed = speedMap[item.id] ?? 1.0;
            const progress =
              item.durationSec > 0
                ? Math.min(1, Math.max(0, curSec / item.durationSec))
                : 0;
            const voiceObj = voices.find((v) => v.id === item.voiceId);

            return (
              <div
                key={item.id}
                className={`group relative flex flex-col p-space-lg rounded-xl bg-surface-container-low hover:bg-surface-container transition-all duration-300 shadow-md border ${
                  isPlaying
                    ? 'border-tertiary/50 shadow-[0_0_24px_-6px_rgba(76,215,246,0.3)]'
                    : 'border-outline-variant/15'
                }`}
              >
                {/* Top Metadata Row */}
                <div className="flex flex-wrap items-start justify-between gap-space-md">
                  <div className="flex flex-col gap-space-xs">
                    <div className="flex flex-wrap items-center gap-space-xs">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-label-sm text-label-sm uppercase tracking-wider ${
                          item.format === 'WAV'
                            ? 'bg-primary-container/20 text-primary'
                            : 'bg-secondary-container/20 text-secondary'
                        }`}
                      >
                        {item.specLine}
                      </span>
                      <span className="text-outline text-label-sm">•</span>
                      <span className="font-body-sm text-body-sm text-on-surface-variant flex items-center gap-space-xs">
                        <span className="material-symbols-outlined text-label-md text-outline">
                          schedule
                        </span>
                        {item.timestampLabel}
                      </span>
                    </div>
                    <h2 className="font-headline-sm text-headline-sm text-on-surface tracking-tight group-hover:text-primary transition-colors">
                      {item.title}
                    </h2>
                  </div>

                  {/* Voice Profile Badge */}
                  <div className="flex items-center gap-space-sm px-space-md py-space-xs rounded-xl bg-surface-container-high">
                    <div className="relative w-8 h-8 rounded-full overflow-hidden bg-primary-container/40 flex items-center justify-center shrink-0">
                      <SafeImage
                        src={item.voiceAvatarUrl}
                        alt={item.voiceName}
                        fallbackLabel={item.voiceName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-label-md text-label-md text-on-surface flex items-center gap-space-xs">
                        {item.voiceName}
                        <span className="material-symbols-outlined text-label-sm text-primary">
                          verified
                        </span>
                      </span>
                      <span className="font-label-sm text-label-sm text-on-surface-variant">
                        {item.voiceSubtitle}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Script Snippet */}
                <div className="mt-space-md p-space-md rounded-xl bg-surface-container/60">
                  <p className="font-body-md text-body-md text-on-surface-variant italic line-clamp-2">
                    &ldquo;{item.script}&rdquo;
                  </p>
                </div>

                {/* Waveform Audio Player Component */}
                <div className="mt-space-md p-space-md rounded-xl bg-surface-container flex flex-col gap-space-sm">
                  <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm">
                    <div className="flex items-center gap-space-xs tnum">
                      <span
                        className={`font-semibold ${
                          isPlaying ? 'text-tertiary' : 'text-primary'
                        }`}
                      >
                        {formatTimecode(curSec)}
                      </span>
                      <span className="text-outline">/</span>
                      <span>{item.durationLabel}</span>
                      {isPlaying ? (
                        <span className="ml-space-sm px-1.5 py-0.5 rounded bg-surface-container-high text-tertiary text-[10px] animate-pulse">
                          BERPUTAR
                        </span>
                      ) : (
                        <span className="hidden sm:inline-block ml-space-sm px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface-variant text-[10px]">
                          {item.channelBadge}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-space-md">
                      <button
                        type="button"
                        onClick={() =>
                          setPlayProgressMap((prev) => ({
                            ...prev,
                            [item.id]: Math.max(0, (prev[item.id] ?? 0) - 10),
                          }))
                        }
                        className="text-on-surface-variant hover:text-on-surface flex items-center"
                        title="Mundur 10 detik"
                      >
                        <span className="material-symbols-outlined text-body-md">
                          replay_10
                        </span>
                      </button>
                      <div className="hidden sm:flex items-center gap-space-xs">
                        <span className="material-symbols-outlined text-body-md text-tertiary">
                          volume_up
                        </span>
                        <div className="w-16 h-1 rounded-full bg-surface-container-highest">
                          <div className="w-3/4 h-1 rounded-full bg-primary" />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => cycleSpeed(item.id)}
                        className="px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface hover:text-primary font-label-sm text-label-sm transition-colors tnum"
                        title="Ubah kecepatan putar"
                      >
                        {speed.toFixed(speed % 1 === 0 ? 1 : 2)}x
                      </button>
                    </div>
                  </div>

                  {/* Interactive 48-bar Waveform */}
                  <div
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const ratio = Math.min(
                        1,
                        Math.max(0, (e.clientX - rect.left) / rect.width)
                      );
                      setPlayProgressMap((prev) => ({
                        ...prev,
                        [item.id]: Math.round(ratio * item.durationSec),
                      }));
                    }}
                    className="relative h-14 w-full flex items-center justify-between gap-[2px] sm:gap-[3px] py-1 cursor-pointer overflow-hidden"
                    title="Klik gelombang untuk lompat waktu"
                  >
                    {item.waveform.map((h, idx) => {
                      const barPos = idx / item.waveform.length;
                      const isPlayed = barPos <= progress;
                      return (
                        <div
                          key={idx}
                          style={{ height: `${h}%` }}
                          className={`flex-1 max-w-[5px] rounded-full transition-colors ${
                            isPlayed
                              ? barPos < progress * 0.4
                                ? 'bg-tertiary'
                                : barPos < progress * 0.75
                                ? 'bg-secondary'
                                : 'bg-primary'
                              : 'bg-surface-container-highest'
                          }`}
                        />
                      );
                    })}

                    {progress > 0 && (
                      <div
                        style={{ left: `${progress * 100}%` }}
                        className="absolute top-0 bottom-0 w-1 bg-white rounded-full shadow-[0_0_10px_#4cd7f6] z-10 pointer-events-none"
                      />
                    )}
                  </div>
                </div>

                {/* Action Buttons Footer */}
                <div className="mt-space-md flex flex-wrap items-center justify-between gap-space-sm pt-space-xs">
                  <div className="flex flex-wrap items-center gap-space-sm">
                    <button
                      type="button"
                      onClick={() => toggleCardPlay(item.id)}
                      className={`h-10 px-space-md rounded-xl font-label-lg text-label-lg flex items-center gap-space-xs transition-all duration-200 ${
                        isPlaying
                          ? 'bg-tertiary text-on-tertiary shadow-[0_2px_12px_rgba(76,215,246,0.3)]'
                          : 'bg-surface-container-high text-primary hover:bg-primary hover:text-on-primary'
                      }`}
                    >
                      <span
                        className="material-symbols-outlined text-title-md"
                        style={
                          isPlaying
                            ? { fontVariationSettings: "'FILL' 1" }
                            : undefined
                        }
                      >
                        {isPlaying ? 'pause' : 'play_arrow'}
                      </span>
                      <span>
                        {isPlaying ? 'Jeda Pemutaran' : 'Putar Pratinjau'}
                      </span>
                    </button>

                    {/* Download Button with Format Popover */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenDownloadId((prev) =>
                            prev === item.id ? null : item.id
                          )
                        }
                        className="h-10 px-space-md rounded-xl bg-gradient-to-r from-primary-container to-secondary-container hover:opacity-95 text-white font-label-lg text-label-lg flex items-center gap-space-xs shadow-[0_4px_16px_rgba(124,58,237,0.35)] transition-all"
                      >
                        <span className="material-symbols-outlined text-title-md">
                          download
                        </span>
                        <span>Unduh Audio</span>
                      </button>

                      {openDownloadId === item.id && (
                        <div className="absolute left-0 bottom-full mb-2 w-48 rounded-xl bg-surface-container-high border border-outline-variant/30 shadow-2xl p-1.5 z-40 flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => handleDownloadHistoryItem(item, 'WAV', voiceObj)}
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-primary-container hover:text-on-primary-container text-on-surface text-label-md flex items-center justify-between"
                          >
                            <span>Format WAV</span>
                            <span className="text-[10px] text-tertiary">
                              48kHz
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadHistoryItem(item, 'MP3', voiceObj)}
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-primary-container hover:text-on-primary-container text-on-surface text-label-md flex items-center justify-between"
                          >
                            <span>Format MP3</span>
                            <span className="text-[10px] text-secondary">
                              320kbps
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="relative flex items-center gap-space-xs">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          `${window.location.origin}/audio/${item.id}`
                        );
                        showToast('Tautan audio disalin ke clipboard.');
                      }}
                      className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
                      title="Salin Tautan Audio"
                    >
                      <span className="material-symbols-outlined text-title-md">
                        link
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => useVoiceInStudio(item.voiceId, item.script)}
                      className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
                      title="Buka di Studio Voice Over"
                    >
                      <span className="material-symbols-outlined text-title-md">
                        tune
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId((prev) =>
                          prev === item.id ? null : item.id
                        )
                      }
                      className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
                      title="Opsi Lainnya"
                    >
                      <span className="material-symbols-outlined text-title-md">
                        more_vert
                      </span>
                    </button>

                    {openMenuId === item.id && (
                      <div className="absolute right-0 bottom-full mb-2 w-44 rounded-xl bg-surface-container-high border border-outline-variant/30 shadow-2xl p-1.5 z-40">
                        <button
                          type="button"
                          onClick={async () => {
                            setOpenMenuId(null);
                            try {
                              await deleteHistoryItem(item.id);
                            } catch (err) {
                              showToast(
                                formatSupabaseError(
                                  err,
                                  'Gagal menghapus riwayat.'
                                ),
                                'error'
                              );
                            }
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg text-label-md text-error hover:bg-error-container/30 flex items-center gap-2"
                        >
                          <span className="material-symbols-outlined text-body-lg">
                            delete
                          </span>
                          <span>Hapus Riwayat</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Section: Pagination & Cloud Storage Guarantee Banner */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-space-lg pt-space-md pb-space-xl">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-space-md">
          <span className="font-body-md text-body-md text-on-surface-variant tnum">
            Menampilkan{' '}
            <span className="font-semibold text-on-surface">
              {pagedItems.length}
            </span>{' '}
            dari{' '}
            <span className="font-semibold text-on-surface">
              {filteredHistory.length}
            </span>{' '}
            hasil voice over
          </span>

          <div className="flex items-center gap-space-xs">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="w-9 h-9 rounded-xl bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors disabled:opacity-40"
              aria-label="Halaman Sebelumnya"
            >
              <span className="material-symbols-outlined text-title-md">
                chevron_left
              </span>
            </button>

            {Array.from({ length: totalPages }).map((_, idx) => {
              const pNum = idx + 1;
              const active = pNum === safePage;
              return (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`w-9 h-9 rounded-xl font-label-md text-label-md transition-colors tnum ${
                    active
                      ? 'bg-primary-container text-on-primary-container shadow-sm'
                      : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  {pNum}
                </button>
              );
            })}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-space-sm h-9 rounded-xl bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface font-label-sm text-label-sm flex items-center gap-space-xs transition-colors disabled:opacity-40"
            >
              <span>Selanjutnya</span>
              <span className="material-symbols-outlined text-label-md">
                chevron_right
              </span>
            </button>
          </div>
        </div>

        {/* Cloud Storage Guarantee Banner */}
        <div className="p-space-md rounded-xl bg-surface-container-low flex items-center gap-space-md border border-outline-variant/15">
          <div className="w-10 h-10 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-headline-sm">
              cloud_done
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-label-md text-label-md text-on-surface">
              Penyimpanan Terenkripsi Permanen
            </span>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Perlu arsip jangka panjang? Berkas tersimpan aman tanpa batas waktu di Cloud Storage KlikVoice.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
