import React, { useMemo, useState } from 'react';
import { useVoxMaster } from '../context/VoxMasterContext';
import { SafeImage } from '../components/SafeImage';
import { formatSupabaseError } from '../lib/supabaseService';

type VoiceFilter = 'all' | 'pria' | 'wanita' | 'formal' | 'santai';

export const KoleksiSuaraPage: React.FC = () => {
  const {
    voices,
    maxVoices,
    navigate,
    useVoiceInStudio,
    deleteVoiceMaster,
    playingId,
    playSample,
    showToast,
  } = useVoxMaster();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<VoiceFilter>('all');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteVoice = async (voiceId: string) => {
    setDeletingId(voiceId);
    try {
      await deleteVoiceMaster(voiceId);
      setConfirmDeleteId(null);
      setOpenMenuId(null);
    } catch (err) {
      showToast(
        formatSupabaseError(err, 'Gagal menghapus master suara.'),
        'error'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const filteredVoices = useMemo(() => {
    return voices.filter((v) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.categoryLabel.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q);

      if (!matchSearch) return false;
      if (filter === 'pria') return v.gender === 'Pria';
      if (filter === 'wanita') return v.gender === 'Wanita';
      if (filter === 'formal') return v.category === 'narasi-formal';
      if (filter === 'santai')
        return v.category === 'santai-ramah' || v.category === 'ekspresif';
      return true;
    });
  }, [voices, search, filter]);

  const slotPercent = Math.min(100, Math.round((voices.length / maxVoices) * 100));
  const remainingSlots = Math.max(0, maxVoices - voices.length);

  return (
    <div className="flex flex-col w-full px-4 py-6 sm:px-margin sm:py-space-xl max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="relative w-full overflow-hidden rounded-xl bg-surface-container-low p-space-lg mb-space-xl shadow-xl border border-outline-variant/15">
        <div className="absolute -right-20 -top-24 w-96 h-96 rounded-full bg-primary-container/20 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-24 w-80 h-80 rounded-full bg-secondary-container/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-space-lg">
          <div className="flex flex-col gap-space-xs">
            <div className="flex items-center gap-space-xs text-primary font-label-sm text-label-sm tracking-wider uppercase">
              <span className="material-symbols-outlined text-label-lg">
                spatial_audio_off
              </span>
              <span>Repositori Master Neural Studio</span>
            </div>
            <h1 className="font-headline-lg-mobile sm:font-headline-lg sm:text-headline-lg text-on-surface tracking-tight">
              Koleksi Suara
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant max-w-xl">
              Semua master suara Anda tersimpan di sini. Kelola, pratinjau spektrum frekuensi, atau sematkan langsung ke alur kerja produksi audio AI.
            </p>
          </div>
          <div className="flex items-center gap-space-sm shrink-0">
            <button
              type="button"
              onClick={() => navigate('buat-master-suara')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-space-xs px-space-lg py-3 rounded-xl bg-gradient-to-r from-primary-container via-[#6366F1] to-secondary-container text-white font-label-lg text-label-lg shadow-[0_4px_25px_rgba(124,58,237,0.45)] hover:shadow-[0_6px_30px_rgba(124,58,237,0.65)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
            >
              <span className="material-symbols-outlined text-title-md">mic</span>
              <span>Buat Master Suara</span>
            </button>
          </div>
        </div>
      </div>

      {/* Operational Insights & Slot Capacity Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-space-md mb-space-xl">
        {/* Slot Capacity Card */}
        <div className="md:col-span-5 rounded-xl bg-surface-container-low p-space-md flex flex-col justify-between shadow-md border border-outline-variant/15">
          <div className="flex items-center justify-between mb-space-sm">
            <div className="flex items-center gap-space-xs text-on-surface">
              <span className="material-symbols-outlined text-tertiary">
                memory
              </span>
              <span className="font-label-md text-label-md">
                Kapasitas Slot Neural
              </span>
            </div>
            <span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-primary-container/20 text-primary tnum">
              {slotPercent}% Digunakan
            </span>
          </div>
          <div className="flex items-baseline justify-between mb-space-xs">
            <span className="font-headline-sm text-headline-sm text-on-surface tnum">
              {voices.length}{' '}
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                / {maxVoices} Slot Aktif
              </span>
            </span>
            <span className="font-label-sm text-label-sm text-tertiary">
              {remainingSlots} Slot Tersedia
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden flex gap-0.5 p-0.5">
            {Array.from({ length: maxVoices }).map((_, idx) => (
              <div
                key={idx}
                className={`h-full flex-1 rounded-full ${
                  idx < voices.length
                    ? 'bg-gradient-to-r from-primary to-primary-container'
                    : 'bg-surface-container'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Status & Latency Metric */}
        <div className="md:col-span-7 rounded-xl bg-surface-container-low p-space-md flex flex-col sm:flex-row sm:items-center justify-between gap-space-md shadow-md border border-outline-variant/15">
          <div className="flex items-center gap-space-md">
            <div className="w-12 h-12 rounded-xl bg-surface-container flex items-center justify-center text-secondary shrink-0">
              <span className="material-symbols-outlined text-headline-sm">
                graphic_eq
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                Status Pemrosesan
              </span>
              <span className="font-title-md text-title-md text-on-surface">
                Total {voices.length} Master Suara Aktif
              </span>
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                Model terkompresi 48kHz tanpa kehilangan sampel
              </span>
            </div>
          </div>
          <div className="flex items-center gap-space-xs bg-surface-container px-space-md py-space-sm rounded-xl self-start sm:self-center">
            <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
            <span className="font-label-sm text-label-sm text-on-surface">
              Sinkronisasi GPU Studio
            </span>
          </div>
        </div>
      </div>

      {/* Search & Category Filters Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-space-md mb-space-xl">
        <div className="relative flex-1 max-w-lg">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-title-md pointer-events-none">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama suara, karakter, atau ID model..."
            className="w-full bg-surface-container-low text-on-surface placeholder:text-on-surface-variant/70 pl-11 pr-4 py-3 rounded-xl font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container shadow-sm transition-all border border-outline-variant/15"
          />
        </div>

        <div className="flex items-center gap-space-xs overflow-x-auto no-scrollbar pb-1 lg:pb-0">
          {[
            { id: 'all' as const, label: `Semua (${voices.length})` },
            { id: 'pria' as const, label: 'Suara Pria' },
            { id: 'wanita' as const, label: 'Suara Wanita' },
            { id: 'formal' as const, label: 'Narasi Formal' },
            { id: 'santai' as const, label: 'Santai & Ekspresif' },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-space-md py-2 rounded-xl font-label-md text-label-md transition-all shrink-0 ${
                  active
                    ? 'bg-primary-container text-on-primary-container shadow-[0_2px_12px_rgba(124,58,237,0.3)]'
                    : 'bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Voice Master Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-space-lg mb-space-xl">
        {filteredVoices.map((voice) => {
          const playId = `koleksi-${voice.id}`;
          const isPlaying = playingId === playId;
          const accentBar =
            voice.accentColor === 'tertiary'
              ? 'bg-tertiary'
              : voice.accentColor === 'secondary'
              ? 'bg-secondary'
              : 'bg-primary';
          const accentText =
            voice.accentColor === 'tertiary'
              ? 'text-tertiary'
              : voice.accentColor === 'secondary'
              ? 'text-secondary'
              : 'text-primary';

          return (
            <div
              key={voice.id}
              className="group relative flex flex-col justify-between rounded-xl bg-surface-container-low p-space-lg shadow-lg hover:shadow-2xl transition-all duration-300 border border-outline-variant/15"
            >
              <div className="absolute inset-0 rounded-xl bg-gradient-to-b from-primary-container/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-300" />
              <div className="relative z-10">
                {/* Card Header Info */}
                <div className="flex items-start justify-between gap-space-sm mb-space-md">
                  <div className="flex items-center gap-space-sm min-w-0">
                    <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-surface-container-high shrink-0 flex items-center justify-center shadow-inner">
                      <SafeImage
                        src={voice.avatarUrl}
                        alt={voice.name}
                        fallbackLabel={voice.name}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full bg-tertiary ring-2 ring-surface-container-low" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <h2 className="font-title-md text-title-md text-on-surface truncate">
                        {voice.name}
                      </h2>
                      <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                        Suara {voice.gender} • {voice.createdAt}
                      </span>
                    </div>
                  </div>

                  {/* Triple Dot Menu */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId((prev) =>
                          prev === voice.id ? null : voice.id
                        )
                      }
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                      title="Opsi Suara"
                    >
                      <span className="material-symbols-outlined text-title-md">
                        more_vert
                      </span>
                    </button>
                    {openMenuId === voice.id && (
                      <div className="absolute right-0 mt-1 w-44 rounded-xl bg-surface-container-high border border-outline-variant/30 shadow-xl p-1.5 z-30 flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            useVoiceInStudio(voice.id);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg text-label-md text-on-surface hover:bg-primary-container hover:text-on-primary-container flex items-center gap-2"
                        >
                          <span className="material-symbols-outlined text-body-lg">
                            tune
                          </span>
                          <span>Buka di Studio</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            setConfirmDeleteId(voice.id);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg text-label-md text-error hover:bg-error-container/30 flex items-center gap-2"
                        >
                          <span className="material-symbols-outlined text-body-lg">
                            delete
                          </span>
                          <span>Hapus Suara</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Badges */}
                <div className="flex flex-wrap items-center gap-space-xs mb-space-md">
                  {voice.badges.map((badge, idx) => (
                    <span
                      key={badge}
                      className={`px-2.5 py-0.5 rounded-full font-label-sm text-label-sm ${
                        idx === 0
                          ? 'bg-primary-container/15 text-primary'
                          : idx === 1
                          ? 'bg-secondary-container/20 text-secondary'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {badge}
                    </span>
                  ))}
                </div>

                {/* Description */}
                <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-2 mb-space-md">
                  {voice.description}
                </p>

                {/* Dynamic Audio Waveform Visualizer */}
                <div className="rounded-xl bg-surface-container p-space-md mb-space-lg">
                  <div className="flex items-center justify-between mb-space-sm font-label-sm text-label-sm text-on-surface-variant">
                    <span className={`flex items-center gap-1 ${accentText}`}>
                      <span className="material-symbols-outlined text-label-md">
                        equalizer
                      </span>
                      <span>{voice.spectrumTitle}</span>
                    </span>
                    <span className="tnum">
                      Durasi: {voice.sampleDurationLabel}
                    </span>
                  </div>
                  <div className="flex items-end justify-between h-12 gap-0.5 px-1 py-1">
                    {voice.waveform.map((h, i) => (
                      <div
                        key={i}
                        style={{ height: `${h}%` }}
                        className={`w-1.5 rounded-full transition-all duration-300 ${
                          isPlaying
                            ? i % 2 === 0
                              ? 'bg-tertiary animate-pulse'
                              : 'bg-primary animate-pulse'
                            : i % 3 === 0
                            ? `${accentBar}/60`
                            : i % 3 === 1
                            ? accentBar
                            : 'bg-primary/80'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Buttons Row */}
              {confirmDeleteId === voice.id ? (
                <div className="relative z-10 flex items-center gap-space-sm pt-space-xs">
                  <button
                    type="button"
                    disabled={deletingId === voice.id}
                    onClick={() => handleDeleteVoice(voice.id)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-error text-on-error font-label-md text-label-md hover:opacity-90 disabled:opacity-60 transition-all"
                  >
                    <span className="material-symbols-outlined text-body-lg">
                      delete_forever
                    </span>
                    <span>
                      {deletingId === voice.id ? 'Menghapus...' : 'Konfirmasi Hapus'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === voice.id}
                    onClick={() => setConfirmDeleteId(null)}
                    className="py-2.5 px-3 rounded-xl bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high font-label-md text-label-md transition-colors"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <div className="relative z-10 flex items-center gap-space-sm pt-space-xs">
                  <button
                    type="button"
                    onClick={() =>
                      playSample(playId, voice.sampleText, {
                        rate: voice.ratePreset,
                        pitch: voice.pitchPreset,
                        gender: voice.gender,
                        audioUrl: voice.audioUrl,
                        storageBucket: 'voice-samples',
                        durationSec: voice.sampleDurationSec,
                      })
                    }
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-label-md text-label-md transition-colors ${
                      isPlaying
                        ? 'bg-tertiary text-on-tertiary'
                        : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                    }`}
                  >
                    <span
                      className="material-symbols-outlined text-body-lg"
                      style={isPlaying ? { fontVariationSettings: "'FILL' 1" } : undefined}
                    >
                      {isPlaying ? 'pause' : 'play_arrow'}
                    </span>
                    <span>{isPlaying ? 'Jeda' : 'Putar Sampel'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => useVoiceInStudio(voice.id)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-primary-container text-on-primary-container font-label-md text-label-md shadow-[0_2px_12px_rgba(124,58,237,0.35)] hover:shadow-[0_4px_16px_rgba(124,58,237,0.5)] transition-all"
                  >
                    <span className="material-symbols-outlined text-body-lg">
                      check_circle
                    </span>
                    <span>Gunakan Suara</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(voice.id)}
                    title={`Hapus ${voice.name}`}
                    aria-label={`Hapus ${voice.name}`}
                    className="w-10 h-10 shrink-0 rounded-xl bg-surface-container text-error hover:bg-error-container/30 border border-outline-variant/15 flex items-center justify-center transition-colors"
                  >
                    <span className="material-symbols-outlined text-body-lg">
                      delete
                    </span>
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {/* Add New Voice Slot Card */}
        <button
          type="button"
          onClick={() => navigate('buat-master-suara')}
          className="group relative flex flex-col items-center justify-center text-center rounded-xl bg-surface-container-low/60 hover:bg-surface-container-low p-space-lg transition-all duration-300 min-h-[340px] shadow-sm hover:shadow-xl border border-dashed border-outline-variant/40 hover:border-primary-container/60"
        >
          <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center text-primary group-hover:scale-110 group-hover:bg-primary-container group-hover:text-on-primary transition-all duration-300 shadow-md mb-space-md">
            <span className="material-symbols-outlined text-headline-sm">
              add
            </span>
          </div>
          <h2 className="font-title-md text-title-md text-on-surface mb-space-xs group-hover:text-primary transition-colors">
            Tambah Master Suara Baru
          </h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant max-w-[220px] mb-space-lg">
            {remainingSlots > 0
              ? `Masih tersedia ${remainingSlots} slot model neural untuk pelatihan audio berkualitas studio.`
              : 'Tambahkan model suara baru ke koleksi studio Anda.'}
          </p>
          <span className="inline-flex items-center gap-1 px-space-md py-2 rounded-xl bg-surface-container text-on-surface font-label-sm text-label-sm group-hover:bg-primary-container group-hover:text-on-primary transition-colors">
            <span>Mulai Rekam / Unggah</span>
            <span className="material-symbols-outlined text-label-md">
              arrow_forward
            </span>
          </span>
        </button>
      </div>

      {/* Bottom Quick Assist Panel */}
      <div className="rounded-xl bg-surface-container-low p-space-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-space-md shadow-md border border-outline-variant/15">
        <div className="flex items-center gap-space-md">
          <div className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-tertiary shrink-0">
            <span className="material-symbols-outlined text-title-md">
              auto_awesome
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-label-md text-label-md text-on-surface">
              Pelatihan Suara Instan Menggunakan AI Zero-Shot
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              Hanya butuh 60 detik sampel audio rekaman bersih untuk mereplikasi karakter dan nada artikulasi Anda secara presisi.
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('studio-voice-over')}
          className="px-space-md py-2 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface font-label-md text-label-md transition-colors shrink-0"
        >
          Lanjut ke Studio VO →
        </button>
      </div>
    </div>
  );
};
