import React from 'react';
import { useVoxMaster } from '../context/VoxMasterContext';
import { SafeImage } from '../components/SafeImage';
import { triggerAudioDownload } from '../utils/audioEngine';

export const DashboardPage: React.FC = () => {
  const {
    voices,
    history,
    profile,
    maxVoices,
    isDataLoading,
    navigate,
    useVoiceInStudio,
    playingId,
    playSample,
    showToast,
  } = useVoxMaster();

  const recentVoices = voices.slice(0, 3);
  const recentHistory = history.slice(0, 4);
  const slotPercent = Math.min(100, Math.round((voices.length / maxVoices) * 100));

  return (
    <div className="px-4 py-6 sm:p-gutter flex flex-col gap-space-xl max-w-7xl mx-auto w-full">
      {/* 1. Header Area Konten & Tindakan Cepat */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-lg">
        <div className="flex flex-col gap-space-xs">
          <div className="flex items-center gap-space-xs">
            <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary font-semibold">
              Konsol Utama
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              v2.4 Neural Core
            </span>
          </div>
          <h1 className="font-display-lg text-display-lg-mobile sm:text-display-lg text-on-surface tracking-tight">
            Dashboard
          </h1>
          <p className="font-body-md sm:font-body-lg sm:text-body-lg text-on-surface-variant max-w-2xl">
            Selamat datang kembali,{' '}
            <span className="text-on-surface font-semibold">
              {profile.displayName}!
            </span>{' '}
            Kelola master suara AI Anda dan mulai produksi voice over berkualitas tinggi hari ini.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-space-sm sm:gap-space-md shrink-0">
          <button
            type="button"
            onClick={() => navigate('buat-master-suara')}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-space-xs px-space-lg py-3 rounded-xl font-label-lg text-label-lg text-on-primary-container bg-gradient-to-r from-primary-container to-secondary-container shadow-[0_4px_20px_rgba(124,58,237,0.35)] hover:shadow-[0_4px_28px_rgba(124,58,237,0.55)] hover:scale-[1.01] transition-all duration-200"
          >
            <span className="material-symbols-outlined text-title-md">mic</span>
            <span>Buat Master Suara</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('studio-voice-over')}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-space-xs px-space-lg py-3 rounded-xl font-label-lg text-label-lg text-on-surface bg-surface-container hover:bg-surface-container-high transition-all duration-200 shadow-[0_2px_10px_rgba(0,0,0,0.3)] border border-outline-variant/20"
          >
            <span className="material-symbols-outlined text-title-md text-primary">
              tune
            </span>
            <span>Buka Studio Voice Over</span>
          </button>
        </div>
      </div>

      {/* 2. Kartu Ringkasan (Statistik Utama) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-lg">
        {/* Kartu 1: Total Master Suara */}
        <div className="relative overflow-hidden bg-surface-container p-space-lg rounded-xl flex flex-col justify-between gap-space-md shadow-[0_4px_24px_rgba(0,0,0,0.35)] border border-outline-variant/15">
          <div className="absolute -right-10 -top-10 w-36 h-36 bg-primary-container/20 rounded-full blur-3xl pointer-events-none" />
          <div className="flex items-start justify-between">
            <div className="flex flex-col gap-space-xs">
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                Total Master Suara
              </span>
              <div className="flex items-baseline gap-space-sm">
                <span className="font-display-lg text-display-lg text-on-surface tnum">
                  {voices.length}
                </span>
                <span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                  {voices.length > 0 ? 'Tersinkron Cloud' : 'Belum Ada'}
                </span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center text-primary shadow-inner">
              <span className="material-symbols-outlined text-headline-sm">mic</span>
            </div>
          </div>
          <div className="pt-space-md flex flex-col gap-space-xs">
            <div className="flex items-center justify-between font-label-sm text-label-sm">
              <span className="text-on-surface-variant">
                {voices.length} Suara Aktif &amp; Terlatih
              </span>
              <span className="text-tertiary tnum">
                {voices.length} / {maxVoices} Slot Model
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-tertiary transition-all duration-500"
                style={{ width: `${slotPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Kartu 2: Total Voice Over */}
        <div className="relative overflow-hidden bg-surface-container p-space-lg rounded-xl flex flex-col justify-between gap-space-md shadow-[0_4px_24px_rgba(0,0,0,0.35)] border border-outline-variant/15">
          <div className="absolute -right-10 -top-10 w-36 h-36 bg-secondary-container/25 rounded-full blur-3xl pointer-events-none" />
          <div className="flex items-start justify-between">
            <div className="flex flex-col gap-space-xs">
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                Total Voice Over
              </span>
              <div className="flex items-baseline gap-space-sm">
                <span className="font-display-lg text-display-lg text-on-surface tnum">
                  {history.length}
                </span>
                <span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-secondary-container/20 text-secondary font-semibold">
                  {history.length} Proyek Selesai
                </span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center text-secondary shadow-inner">
              <span className="material-symbols-outlined text-headline-sm">
                graphic_eq
              </span>
            </div>
          </div>
          <div className="pt-space-md flex items-center justify-between font-label-sm text-label-sm text-on-surface-variant">
            <div className="flex items-center gap-space-xs">
              <span className="material-symbols-outlined text-title-md text-tertiary">
                high_quality
              </span>
              <span>Siap diunduh dalam kualitas studio</span>
            </div>
            <span className="font-semibold text-on-surface">WAV 48kHz</span>
          </div>
        </div>

        {/* Kartu 3: Akurasi & Latensi Sintesis */}
        <div className="relative overflow-hidden bg-surface-container p-space-lg rounded-xl flex flex-col justify-between gap-space-md shadow-[0_4px_24px_rgba(0,0,0,0.35)] border border-outline-variant/15 md:col-span-2 lg:col-span-1">
          <div className="absolute -right-10 -top-10 w-36 h-36 bg-tertiary-container/20 rounded-full blur-3xl pointer-events-none" />
          <div className="flex items-start justify-between">
            <div className="flex flex-col gap-space-xs">
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                Akurasi &amp; Latensi Sintesis
              </span>
              <div className="flex items-baseline gap-space-sm">
                <span className="font-display-lg text-display-lg text-on-surface tnum">
                  99.8%
                </span>
                <span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-tertiary/10 text-tertiary font-semibold">
                  &lt; 140ms
                </span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center text-tertiary shadow-inner">
              <span className="material-symbols-outlined text-headline-sm">speed</span>
            </div>
          </div>
          <div className="pt-space-md flex items-center justify-between font-label-sm text-label-sm text-on-surface-variant">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
              Mesin Neural TTS v2.4 Optimal
            </span>
            <span className="text-primary font-semibold">Tingkat Master</span>
          </div>
        </div>
      </div>

      {/* 3. Bagian Master Suara Terbaru */}
      <div className="flex flex-col gap-space-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-space-xs">
            <span className="material-symbols-outlined text-title-md text-primary">
              record_voice_over
            </span>
            <h2 className="font-headline-sm sm:font-headline-md sm:text-headline-md text-on-surface">
              Master Suara Terbaru
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('koleksi-suara')}
            className="group flex items-center gap-1 font-label-lg text-label-lg text-primary hover:text-on-surface transition-colors self-start sm:self-auto"
          >
            <span>Lihat Semua Koleksi Suara</span>
            <span className="material-symbols-outlined text-title-md group-hover:translate-x-1 transition-transform">
              arrow_forward
            </span>
          </button>
        </div>

        {isDataLoading ? (
          <div className="bg-surface-container p-space-xl rounded-xl border border-outline-variant/15 flex items-center justify-center gap-3 text-on-surface-variant">
            <span className="material-symbols-outlined animate-spin text-primary">
              progress_activity
            </span>
            <span>Memuat master suara dari Supabase...</span>
          </div>
        ) : recentVoices.length === 0 ? (
          <div className="bg-surface-container p-space-xl rounded-xl border border-dashed border-outline-variant/30 flex flex-col sm:flex-row items-center justify-between gap-space-md">
            <div className="flex items-center gap-space-md">
              <div className="w-12 h-12 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-headline-sm">
                  mic
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-title-md text-title-md text-on-surface">
                  Belum Ada Master Suara Tersimpan
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Rekam suara Anda atau unggah file MP3/WAV untuk membuat master suara pertama.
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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-space-lg">
          {recentVoices.map((voice) => {
            const samplePlayId = `dash-voice-${voice.id}`;
            const isPlaying = playingId === samplePlayId;
            const dotClass =
              voice.accentColor === 'primary'
                ? 'bg-primary'
                : voice.accentColor === 'tertiary'
                ? 'bg-tertiary'
                : 'bg-secondary';

            return (
              <div
                key={voice.id}
                className="bg-surface-container p-space-lg rounded-xl flex flex-col justify-between gap-space-lg shadow-[0_4px_20px_rgba(0,0,0,0.25)] hover:bg-surface-container-high transition-all duration-200 border border-outline-variant/15"
              >
                <div className="flex flex-col gap-space-md">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-space-sm min-w-0">
                      <div className="relative shrink-0">
                        <SafeImage
                          src={voice.avatarUrl}
                          alt={voice.name}
                          fallbackLabel={voice.name}
                          className="w-12 h-12 rounded-full object-cover shadow-md"
                        />
                        <span
                          className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full ${dotClass} ring-2 ring-surface-container`}
                        />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title-md text-title-md text-on-surface truncate">
                          {voice.name}
                        </span>
                        <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                          Suara {voice.gender} • {voice.createdAt}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('koleksi-suara')}
                      aria-label={`Kelola ${voice.name}`}
                      className="text-on-surface-variant hover:text-on-surface transition-colors p-1 rounded-lg hover:bg-surface-container-highest"
                    >
                      <span className="material-symbols-outlined text-title-md">
                        more_vert
                      </span>
                    </button>
                  </div>

                  {/* Chips & Badges */}
                  <div className="flex flex-wrap items-center gap-space-xs">
                    {voice.badges.map((badge, idx) => (
                      <span
                        key={badge}
                        className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm font-semibold ${
                          idx === 0
                            ? 'bg-primary/10 text-primary'
                            : idx === 1
                            ? 'bg-tertiary/10 text-tertiary'
                            : 'bg-surface-container-highest text-on-surface-variant'
                        }`}
                      >
                        {badge}
                      </span>
                    ))}
                  </div>

                  {/* Mini Waveform Visualizer */}
                  <div className="p-space-sm rounded-xl bg-surface-container-lowest flex items-center gap-space-sm">
                    <button
                      type="button"
                      onClick={() =>
                        playSample(samplePlayId, voice.sampleText, {
                          rate: voice.ratePreset,
                          pitch: voice.pitchPreset,
                          gender: voice.gender,
                          audioUrl: voice.audioUrl,
                          durationSec: voice.sampleDurationSec,
                        })
                      }
                      aria-label={`Putar Pratinjau ${voice.name}`}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center hover:scale-105 transition-all shrink-0 ${
                        isPlaying
                          ? 'bg-tertiary text-on-tertiary shadow-[0_0_16px_rgba(76,215,246,0.4)]'
                          : 'bg-primary-container text-on-primary-container'
                      }`}
                    >
                      <span
                        className="material-symbols-outlined text-title-md"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        {isPlaying ? 'pause' : 'play_arrow'}
                      </span>
                    </button>
                    <div className="flex-1 flex items-center justify-between gap-0.5 h-8 overflow-hidden px-1">
                      {voice.waveform.slice(0, 12).map((h, i) => (
                        <span
                          key={i}
                          style={{ height: `${Math.max(20, h)}%` }}
                          className={`w-1 rounded-full transition-all duration-300 ${
                            isPlaying
                              ? i % 2 === 0
                                ? 'bg-tertiary animate-pulse'
                                : 'bg-primary animate-pulse'
                              : i % 3 === 0
                              ? 'bg-primary/70'
                              : i % 3 === 1
                              ? 'bg-tertiary/80'
                              : 'bg-secondary/70'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-label-sm text-label-sm text-on-surface-variant tnum shrink-0">
                      {voice.sampleDurationLabel}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => useVoiceInStudio(voice.id)}
                  className="w-full py-2.5 rounded-xl font-label-lg text-label-lg text-center bg-surface-container-high hover:bg-primary-container hover:text-on-primary-container text-on-surface transition-all duration-200"
                >
                  Gunakan di Studio
                </button>
              </div>
            );
          })}
        </div>
        )}
      </div>

      {/* 4. Bagian Aktivitas Terbaru */}
      <div className="flex flex-col gap-space-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-xs">
          <div className="flex flex-col">
            <div className="flex items-center gap-space-xs">
              <span className="material-symbols-outlined text-title-md text-tertiary">
                history
              </span>
              <h2 className="font-headline-sm sm:font-headline-md sm:text-headline-md text-on-surface">
                Aktivitas Terbaru
              </h2>
            </div>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Riwayat pembuatan dan ekspor voice over terakhir
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('riwayat-hasil')}
            className="font-label-md text-label-md text-primary hover:text-on-surface transition-colors self-start sm:self-auto"
          >
            Lihat Riwayat Lengkap →
          </button>
        </div>

        {recentHistory.length === 0 && !isDataLoading ? (
          <div className="bg-surface-container p-space-xl rounded-xl border border-dashed border-outline-variant/30 flex flex-col sm:flex-row items-center justify-between gap-space-md">
            <div className="flex items-center gap-space-md">
              <div className="w-12 h-12 rounded-xl bg-secondary-container/20 text-secondary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-headline-sm">
                  history
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-title-md text-title-md text-on-surface">
                  Belum Ada Aktivitas Voice Over
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Hasil voice over yang Anda simpan dari Studio akan tampil di sini.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('studio-voice-over')}
              className="px-space-lg py-2.5 rounded-xl bg-surface-container-high hover:bg-primary-container text-on-surface hover:text-on-primary-container font-label-lg text-label-lg transition-colors shrink-0"
            >
              Buka Studio Voice Over
            </button>
          </div>
        ) : (
        <>
        {/* Desktop Table View */}
        <div className="hidden md:block bg-surface-container rounded-xl overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.3)] border border-outline-variant/15">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm uppercase tracking-wider">
                  <th className="px-space-lg py-space-md">
                    Judul Proyek &amp; Spesifikasi
                  </th>
                  <th className="px-space-md py-space-md">Pengisi Suara</th>
                  <th className="px-space-md py-space-md">Tanggal</th>
                  <th className="px-space-md py-space-md">Status</th>
                  <th className="px-space-lg py-space-md text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-high font-body-md text-body-md">
                {recentHistory.map((item) => {
                  const rowPlayId = `dash-hist-${item.id}`;
                  const isPlaying = playingId === rowPlayId;
                  const voiceObj = voices.find((v) => v.id === item.voiceId);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-surface-container-high/60 transition-colors group"
                    >
                      <td className="px-space-lg py-space-md">
                        <div className="flex items-center gap-space-md">
                          <div className="w-10 h-10 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-headline-sm">
                              audio_file
                            </span>
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-title-md text-title-md text-on-surface group-hover:text-primary transition-colors truncate">
                              {item.title}
                            </span>
                            <span className="font-body-sm text-body-sm text-on-surface-variant">
                              {item.categoryLabel} • Durasi: {item.durationLabel} •{' '}
                              {item.shortSpec}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-space-md py-space-md whitespace-nowrap">
                        <div className="flex items-center gap-space-xs">
                          <span className="w-2 h-2 rounded-full bg-primary" />
                          <span className="font-label-lg text-label-lg text-on-surface">
                            {item.voiceName}
                          </span>
                        </div>
                      </td>
                      <td className="px-space-md py-space-md whitespace-nowrap text-on-surface-variant font-body-sm">
                        {item.dateLabel}
                      </td>
                      <td className="px-space-md py-space-md whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-space-sm py-0.5 rounded-full font-label-sm text-label-sm bg-tertiary-container/30 text-tertiary font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
                          {item.status}
                        </span>
                      </td>
                      <td className="px-space-lg py-space-md whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-space-xs">
                          <button
                            type="button"
                            onClick={() =>
                              playSample(rowPlayId, item.script, {
                                rate: voiceObj?.ratePreset ?? 1.0,
                                pitch: voiceObj?.pitchPreset ?? 1.0,
                                gender: voiceObj?.gender,
                                audioUrl: item.audioUrl,
                                durationSec: item.durationSec,
                              })
                            }
                            aria-label={`Putar ${item.title}`}
                            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                              isPlaying
                                ? 'bg-tertiary text-on-tertiary'
                                : 'bg-surface-container-high hover:bg-primary hover:text-on-primary text-on-surface'
                            }`}
                          >
                            <span className="material-symbols-outlined text-title-md">
                              {isPlaying ? 'pause' : 'play_arrow'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              triggerAudioDownload(
                                item.title,
                                item.format,
                                voiceObj,
                                Math.min(8, item.durationSec),
                                item.audioUrl
                              );
                              showToast(
                                `Mengunduh ${item.title} (${item.format})...`
                              );
                            }}
                            aria-label={`Unduh ${item.title}`}
                            className="w-9 h-9 rounded-xl bg-surface-container-high hover:bg-tertiary hover:text-on-tertiary text-on-surface flex items-center justify-center transition-colors"
                          >
                            <span className="material-symbols-outlined text-title-md">
                              download
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile Card View (< md) */}
        <div className="grid grid-cols-1 gap-3 md:hidden">
          {recentHistory.map((item) => {
            const rowPlayId = `dash-hist-mob-${item.id}`;
            const isPlaying = playingId === rowPlayId;
            const voiceObj = voices.find((v) => v.id === item.voiceId);

            return (
              <div
                key={item.id}
                className="bg-surface-container p-4 rounded-xl border border-outline-variant/15 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-title-md">
                        audio_file
                      </span>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title-md text-title-md text-on-surface truncate">
                        {item.title}
                      </span>
                      <span className="font-body-sm text-body-sm text-on-surface-variant">
                        {item.voiceName} • {item.dateLabel}
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full font-label-sm text-label-sm bg-tertiary-container/30 text-tertiary shrink-0">
                    {item.status}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-outline-variant/15">
                  <span className="text-body-sm text-on-surface-variant tnum">
                    Durasi {item.durationLabel} • {item.shortSpec}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        playSample(rowPlayId, item.script, {
                          rate: voiceObj?.ratePreset ?? 1.0,
                          pitch: voiceObj?.pitchPreset ?? 1.0,
                          gender: voiceObj?.gender,
                          audioUrl: item.audioUrl,
                          durationSec: item.durationSec,
                        })
                      }
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        isPlaying
                          ? 'bg-tertiary text-on-tertiary'
                          : 'bg-surface-container-high text-on-surface'
                      }`}
                    >
                      <span className="material-symbols-outlined text-title-md">
                        {isPlaying ? 'pause' : 'play_arrow'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerAudioDownload(
                          item.title,
                          item.format,
                          voiceObj,
                          Math.min(8, item.durationSec),
                          item.audioUrl
                        );
                        showToast(`Mengunduh ${item.title} (${item.format})...`);
                      }}
                      className="w-9 h-9 rounded-xl bg-surface-container-high text-on-surface flex items-center justify-center"
                    >
                      <span className="material-symbols-outlined text-title-md">
                        download
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        </>
        )}
      </div>

      {/* 5. Banner Aksi Pintar / Quick Start */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-surface-container via-surface-container-high to-surface-container p-space-lg sm:p-space-xl shadow-[0_8px_30px_rgba(0,0,0,0.4)] border border-outline-variant/20">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-primary-container/15 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-space-lg">
          <div className="flex flex-col gap-space-xs max-w-2xl">
            <div className="flex items-center gap-space-xs text-primary font-label-sm text-label-sm uppercase tracking-wider font-semibold">
              <span className="material-symbols-outlined text-title-md">
                auto_awesome
              </span>
              <span>Studio Voice Over AI Berkecepatan Tinggi</span>
            </div>
            <h3 className="font-headline-sm sm:font-headline-md sm:text-headline-md text-on-surface">
              Siap Memproduksi Voice Over Berikutnya?
            </h3>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Gunakan master suara yang telah terlatih untuk menghasilkan narasi instan dalam hitungan detik, atau rekam sampel baru untuk melatih karakter suara unik Anda.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-space-sm sm:gap-space-md shrink-0">
            <button
              type="button"
              onClick={() => navigate('buat-master-suara')}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-space-xs px-space-md py-2.5 rounded-xl font-label-lg text-label-lg bg-surface-container-highest hover:bg-surface-bright text-on-surface transition-colors"
            >
              <span className="material-symbols-outlined text-title-md text-tertiary">
                mic
              </span>
              <span>Rekam Sampel Baru</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('studio-voice-over')}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-space-xs px-space-lg py-2.5 rounded-xl font-label-lg text-label-lg bg-gradient-to-r from-primary-container to-secondary-container text-on-primary-container shadow-[0_4px_20px_rgba(124,58,237,0.35)] hover:shadow-[0_4px_28px_rgba(124,58,237,0.55)] transition-all"
            >
              <span className="material-symbols-outlined text-title-md">
                edit_note
              </span>
              <span>Tulis Naskah Voice Over</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
