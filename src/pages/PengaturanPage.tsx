import React, { useEffect, useRef, useState } from 'react';
import { useVoxMaster } from '../context/VoxMasterContext';
import { USER_AVATAR_URL } from '../data/mockData';
import { SafeImage } from '../components/SafeImage';
import { formatSupabaseError } from '../lib/supabaseService';
import {
  getCustomVoiceServerUrl,
  getVoiceCloneApiKey,
  setCustomVoiceServerUrl,
  setVoiceCloneApiKey,
  testCustomVoiceServer,
} from '../lib/voiceCloneService';

export const PengaturanPage: React.FC = () => {
  const {
    profile,
    updateProfile,
    voices,
    maxVoices,
    totalStorageGb,
    showToast,
    logout,
  } = useVoxMaster();

  const [fullName, setFullName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email);
  const [language, setLanguage] = useState(profile.language);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [defaultQuality, setDefaultQuality] = useState(profile.defaultQuality);
  const [avatarPreview, setAvatarPreview] = useState(profile.avatarUrl);
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [elevenLabsKey, setElevenLabsKey] = useState(() => getVoiceCloneApiKey());
  const [showApiKey, setShowApiKey] = useState(false);
  const [customServerUrl, setCustomServerUrlState] = useState(() =>
    getCustomVoiceServerUrl()
  );
  const [testingServer, setTestingServer] = useState(false);
  const [serverStatusLabel, setServerStatusLabel] = useState<string>('');

  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFullName(profile.fullName);
    setEmail(profile.email);
    setLanguage(profile.language);
    setTimezone(profile.timezone);
    setDefaultQuality(profile.defaultQuality);
    setAvatarPreview(profile.avatarUrl);
  }, [profile]);

  const slotPercent = Math.min(100, Math.round((voices.length / maxVoices) * 100));
  const storagePercent = Math.min(
    100,
    Math.round((totalStorageGb / (profile.storageQuotaGb || 10)) * 100)
  );

  const handleSave = async () => {
    if (!fullName.trim() || !email.trim()) {
      showToast('Nama lengkap dan email tidak boleh kosong.', 'error');
      return;
    }
    setIsSaving(true);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        email: email.trim(),
        language,
        timezone,
        defaultQuality,
        avatarUrl: avatarPreview,
      });
      showToast('Perubahan pengaturan profil berhasil disimpan ke Supabase.');
    } catch (err) {
      showToast(
        formatSupabaseError(err, 'Gagal menyimpan pengaturan profil.'),
        'error'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setFullName(profile.fullName);
    setEmail(profile.email);
    setLanguage(profile.language);
    setTimezone(profile.timezone);
    setDefaultQuality(profile.defaultQuality);
    setAvatarPreview(profile.avatarUrl);
    showToast('Perubahan dibatalkan.', 'info');
  };

  const handleCopyId = () => {
    navigator.clipboard?.writeText(profile.userId);
    setCopied(true);
    showToast('ID Pengguna disalin ke clipboard.');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative w-full overflow-hidden px-4 py-6 sm:px-margin sm:py-space-xl flex flex-col gap-space-xl max-w-7xl mx-auto">
      {/* Ambient Studio Lights */}
      <div className="absolute -top-32 -left-20 w-96 h-96 rounded-full bg-primary-container/10 blur-[120px] pointer-events-none" />
      <div className="absolute top-1/3 -right-24 w-80 h-80 rounded-full bg-secondary-container/10 blur-[130px] pointer-events-none" />

      {/* Header Section */}
      <div className="relative z-10 flex flex-col gap-space-xs">
        <div className="inline-flex items-center gap-space-xs self-start px-space-sm py-1 rounded-full bg-surface-container border border-outline-variant/30 backdrop-blur-md">
          <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-pulse" />
          <span className="font-label-sm text-label-sm text-primary uppercase tracking-widest">
            KONTROL AKUN &amp; PREFERENSI SISTEM
          </span>
        </div>
        <h1 className="font-headline-lg-mobile sm:font-headline-lg sm:text-headline-lg text-on-surface tracking-tight mt-1">
          Pengaturan
        </h1>
        <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl">
          Kelola informasi akun Anda, preferensi studio audio, dan verifikasi spesifikasi lisensi neural.
        </p>
      </div>

      {/* Main Content 2-Column Grid */}
      <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-space-lg items-start">
        {/* Left Column (7 Cols) */}
        <div className="xl:col-span-7 flex flex-col gap-space-lg">
          {/* Card 1: Profil Pengguna */}
          <div className="rounded-xl bg-surface-container-low p-space-lg flex flex-col gap-space-lg shadow-sm border border-outline-variant/20 hover:border-outline-variant/40 transition-all duration-300">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-space-sm">
                <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary shrink-0">
                  <span className="material-symbols-outlined text-title-md">
                    person
                  </span>
                </div>
                <div className="flex flex-col">
                  <h2 className="font-title-md text-title-md text-on-surface">
                    Profil Pengguna
                  </h2>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Perbarui foto dan identitas profil yang digunakan di KlikVoice.
                  </p>
                </div>
              </div>
              <span className="hidden sm:inline-flex px-space-sm py-0.5 rounded-full bg-surface-container text-tertiary font-label-sm text-label-sm border border-tertiary/20">
                Profil Terverifikasi
              </span>
            </div>

            {/* Avatar Upload Area */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-space-md p-space-md rounded-xl bg-surface-container/60 border border-outline-variant/15">
              <div className="relative group shrink-0">
                <div className="w-24 h-24 rounded-full overflow-hidden p-0.5 bg-gradient-to-tr from-primary-container via-secondary to-tertiary shadow-[0_0_24px_rgba(124,58,237,0.3)]">
                  <SafeImage
                    src={avatarPreview}
                    alt="Avatar Pengguna"
                    fallbackLabel={fullName}
                    className="w-full h-full rounded-full object-cover bg-surface-dim"
                  />
                </div>
                <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-tertiary-container border-2 border-surface-container-low flex items-center justify-center text-on-tertiary">
                  <span className="material-symbols-outlined text-xs">mic</span>
                </span>
              </div>

              <div className="flex flex-col items-center sm:items-start justify-center gap-space-xs text-center sm:text-left flex-1">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-space-xs">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="px-space-md py-1.5 rounded-xl bg-surface-container-high text-on-surface font-label-md text-label-md hover:bg-surface-bright hover:text-white transition-all flex items-center gap-1.5 border border-outline-variant/30"
                  >
                    <span className="material-symbols-outlined text-base text-primary">
                      photo_camera
                    </span>
                    <span>Ubah Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarPreview('');
                      showToast('Foto profil dikembalikan ke inisial.', 'info');
                    }}
                    className="px-space-md py-1.5 rounded-xl bg-surface-container/40 text-on-surface-variant font-label-md text-label-md hover:bg-error-container/20 hover:text-error transition-all"
                  >
                    Hapus
                  </button>
                  {avatarPreview !== USER_AVATAR_URL && (
                    <button
                      type="button"
                      onClick={() => setAvatarPreview(USER_AVATAR_URL)}
                      className="px-space-sm py-1.5 rounded-xl text-primary font-label-sm hover:underline"
                    >
                      Reset Default
                    </button>
                  )}
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setAvatarPreview(URL.createObjectURL(file));
                        showToast('Pratinjau foto diperbarui.');
                      }
                    }}
                  />
                </div>
                <p className="font-body-sm text-body-sm text-on-surface-variant pt-1">
                  Format file didukung: JPG, PNG atau WebP. Maks 5MB.
                </p>
              </div>
            </div>

            {/* Form Fields */}
            <div className="flex flex-col gap-space-md">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="full-name"
                  className="font-label-lg text-label-lg text-on-surface flex items-center justify-between"
                >
                  <span>Nama Lengkap</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Terlihat di kredensial audio
                  </span>
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-space-md text-on-surface-variant material-symbols-outlined text-body-lg pointer-events-none">
                    badge
                  </span>
                  <input
                    id="full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Masukkan nama lengkap"
                    className="w-full bg-surface-container border border-outline-variant/30 rounded-xl pl-11 pr-space-md py-2.5 font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 transition-all"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="email-address"
                  className="font-label-lg text-label-lg text-on-surface flex items-center justify-between"
                >
                  <span>Alamat Email</span>
                  <span className="font-label-sm text-label-sm text-tertiary">
                    Akses Utama SSO
                  </span>
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-space-md text-on-surface-variant material-symbols-outlined text-body-lg pointer-events-none">
                    mail
                  </span>
                  <input
                    id="email-address"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full bg-surface-container border border-outline-variant/30 rounded-xl pl-11 pr-32 py-2.5 font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 transition-all"
                  />
                  <div className="absolute right-2.5 px-2 py-0.5 rounded-full bg-tertiary-container/40 border border-tertiary/40 flex items-center gap-1 text-on-tertiary-container">
                    <span className="material-symbols-outlined text-xs">
                      verified
                    </span>
                    <span className="font-label-sm text-label-sm">
                      Terverifikasi
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md pt-space-xs">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="interface-language"
                    className="font-label-lg text-label-lg text-on-surface"
                  >
                    Bahasa Antarmuka
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-space-md text-on-surface-variant material-symbols-outlined text-body-lg pointer-events-none">
                      translate
                    </span>
                    <select
                      id="interface-language"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full bg-surface-container border border-outline-variant/30 rounded-xl pl-11 pr-10 py-2.5 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 appearance-none cursor-pointer transition-all"
                    >
                      <option>Bahasa Indonesia</option>
                      <option>English (US - Studio Audio)</option>
                      <option>日本語 (Voice Model Standard)</option>
                    </select>
                    <span className="absolute right-space-md text-on-surface-variant material-symbols-outlined text-body-lg pointer-events-none">
                      expand_more
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="user-timezone"
                    className="font-label-lg text-label-lg text-on-surface"
                  >
                    Zona Waktu
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-space-md text-on-surface-variant material-symbols-outlined text-body-lg pointer-events-none">
                      schedule
                    </span>
                    <select
                      id="user-timezone"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="w-full bg-surface-container border border-outline-variant/30 rounded-xl pl-11 pr-10 py-2.5 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 appearance-none cursor-pointer transition-all"
                    >
                      <option>(GMT+07:00) Asia/Jakarta (WIB)</option>
                      <option>(GMT+08:00) Asia/Makassar (WITA)</option>
                      <option>(GMT+09:00) Asia/Jayapura (WIT)</option>
                      <option>(GMT+00:00) UTC Universal Synchronized</option>
                    </select>
                    <span className="absolute right-space-md text-on-surface-variant material-symbols-outlined text-body-lg pointer-events-none">
                      expand_more
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Kualitas Default Render AI */}
          <div className="rounded-xl bg-surface-container-low p-space-lg flex flex-col gap-space-md shadow-sm border border-outline-variant/20">
            <div className="flex items-center gap-space-sm">
              <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-secondary">
                <span className="material-symbols-outlined text-title-md">
                  equalizer
                </span>
              </div>
              <div className="flex flex-col">
                <h3 className="font-title-md text-title-md text-on-surface">
                  Kualitas Default Render AI
                </h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Konfigurasi resolusi audio bawaan saat mengekspor voice over.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-sm pt-space-xs">
              {[
                {
                  id: 'master-48' as const,
                  title: 'Master 48kHz',
                  desc: 'Lossless WAV 24-bit untuk pascaproduksi broadcast.',
                },
                {
                  id: 'podcast-44' as const,
                  title: 'Podcast 44.1kHz',
                  desc: 'Streaming MP3 320kbps hemat bandwidth.',
                },
                {
                  id: 'draft' as const,
                  title: 'Draft Cepat',
                  desc: 'Pratinjau instan latensi super rendah 0.1s.',
                },
              ].map((opt) => {
                const active = defaultQuality === opt.id;
                return (
                  <label
                    key={opt.id}
                    onClick={() => setDefaultQuality(opt.id)}
                    className={`flex flex-col gap-1 p-space-sm rounded-xl border relative cursor-pointer transition-all ${
                      active
                        ? 'bg-surface-container/70 border-primary-container/60 shadow-[0_0_16px_-4px_rgba(124,58,237,0.3)]'
                        : 'bg-surface-container/40 border-outline-variant/20 hover:bg-surface-container'
                    }`}
                  >
                    <input
                      type="radio"
                      name="audio-bitrate"
                      checked={active}
                      onChange={() => setDefaultQuality(opt.id)}
                      className="sr-only"
                    />
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-label-lg text-label-lg ${
                          active ? 'text-primary' : 'text-on-surface'
                        }`}
                      >
                        {opt.title}
                      </span>
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          active
                            ? 'bg-primary shadow-[0_0_8px_#d2bbff]'
                            : 'bg-transparent border border-outline-variant'
                        }`}
                      />
                    </div>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">
                      {opt.desc}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Card 3: Mesin AI Voice Cloning (ElevenLabs) */}
          <div className="rounded-xl bg-surface-container-low border border-outline-variant/15 p-space-lg flex flex-col gap-space-md">
            <div className="flex items-start justify-between gap-space-md">
              <div className="flex items-center gap-space-sm">
                <span className="material-symbols-outlined text-primary text-title-lg">
                  record_voice_over
                </span>
                <div>
                  <h2 className="font-title-md text-title-md text-on-surface">
                    Mesin AI Voice Cloning (ElevenLabs)
                  </h2>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                    Diperlukan agar naskah di Studio Voice Over dibacakan menggunakan timbre suara MP3 master Anda secara nyata.
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm shrink-0 ${
                  elevenLabsKey.trim()
                    ? 'bg-tertiary/15 text-tertiary'
                    : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                {elevenLabsKey.trim() ? 'Aktif' : 'Belum Diatur'}
              </span>
            </div>

            <div className="flex flex-col gap-space-xs">
              <label
                htmlFor="elevenlabs-api-key"
                className="font-label-md text-label-md text-on-surface"
              >
                ElevenLabs API Key
              </label>
              <div className="flex flex-col sm:flex-row gap-space-sm">
                <div className="relative flex-1">
                  <input
                    id="elevenlabs-api-key"
                    type={showApiKey ? 'text' : 'password'}
                    value={elevenLabsKey}
                    onChange={(e) => setElevenLabsKey(e.target.value)}
                    placeholder="sk_..."
                    className="w-full rounded-xl bg-surface-container border border-outline-variant/25 px-space-md py-space-sm pr-10 font-body-sm text-body-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                    aria-label={showApiKey ? 'Sembunyikan API Key' : 'Tampilkan API Key'}
                  >
                    <span className="material-symbols-outlined text-title-sm">
                      {showApiKey ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = elevenLabsKey.trim();
                    setVoiceCloneApiKey(trimmed);
                    setElevenLabsKey(trimmed);
                    showToast(
                      trimmed
                        ? 'API Key ElevenLabs berhasil disimpan di browser Anda.'
                        : 'API Key ElevenLabs dihapus.'
                    );
                  }}
                  className="px-space-lg py-space-sm rounded-xl bg-gradient-to-r from-primary to-primary-container text-on-primary font-label-md text-label-md hover:opacity-95 transition-opacity shrink-0"
                >
                  Simpan API Key
                </button>
                {elevenLabsKey.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceCloneApiKey('');
                      setElevenLabsKey('');
                      showToast('API Key ElevenLabs dihapus.');
                    }}
                    className="px-space-md py-space-sm rounded-xl border border-outline-variant/30 text-on-surface-variant hover:text-error hover:border-error/40 font-label-md text-label-md transition-colors shrink-0"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <p className="font-label-sm text-label-sm text-on-surface-variant">
                Disimpan secara lokal di browser (localStorage) dan tidak pernah diunggah ke repositori Git. Saat membuat API Key di ElevenLabs, aktifkan izin <strong className="text-on-surface">Voices (Read & Write)</strong> dan <strong className="text-on-surface">Text to Speech</strong> (atau pilih mode tanpa pembatasan izin).
              </p>
            </div>
          </div>

          {/* Card 4: Server Kloning Suara Gratis (Open-Source PC / Google Colab) */}
          <div className="rounded-xl bg-surface-container-low border border-outline-variant/15 p-space-lg flex flex-col gap-space-md">
            <div className="flex items-start justify-between gap-space-md">
              <div className="flex items-center gap-space-sm">
                <span className="material-symbols-outlined text-tertiary text-title-lg">
                  dns
                </span>
                <div>
                  <h2 className="font-title-md text-title-md text-on-surface">
                    Server Kloning Gratis — Chatterbox / XTTS-v2 (PC / Colab)
                  </h2>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                    Kloning langsung dari file MP3 Master Suara Anda tanpa langganan berbayar ElevenLabs. Jalankan skrip server di PC atau Google Colab gratis lalu masukkan URL-nya di sini.
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm shrink-0 ${
                  customServerUrl.trim()
                    ? 'bg-tertiary/15 text-tertiary'
                    : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                {serverStatusLabel || (customServerUrl.trim() ? 'Aktif' : 'Belum Diatur')}
              </span>
            </div>

            <div className="flex flex-col gap-space-xs">
              <label
                htmlFor="custom-clone-server-url"
                className="font-label-md text-label-md text-on-surface"
              >
                URL Server Kloning (Lokal / Cloudflare / Ngrok)
              </label>
              <div className="flex flex-col sm:flex-row gap-space-sm">
                <input
                  id="custom-clone-server-url"
                  type="url"
                  value={customServerUrl}
                  onChange={(e) => {
                    setCustomServerUrlState(e.target.value);
                    setServerStatusLabel('');
                  }}
                  placeholder="http://localhost:8020 atau https://xxxx.trycloudflare.com"
                  className="flex-1 rounded-xl bg-surface-container border border-outline-variant/25 px-space-md py-space-sm font-body-sm text-body-sm text-on-surface focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = customServerUrl.trim().replace(/\/+$/, '');
                    setCustomVoiceServerUrl(trimmed);
                    setCustomServerUrlState(trimmed);
                    showToast(
                      trimmed
                        ? 'URL Server Kloning Gratis berhasil disimpan.'
                        : 'URL Server Kloning Gratis dihapus.'
                    );
                  }}
                  className="px-space-lg py-space-sm rounded-xl bg-gradient-to-r from-tertiary to-primary-container text-on-primary font-label-md text-label-md hover:opacity-95 transition-opacity shrink-0"
                >
                  Simpan URL
                </button>
                <button
                  type="button"
                  disabled={testingServer || !customServerUrl.trim()}
                  onClick={async () => {
                    const trimmed = customServerUrl.trim().replace(/\/+$/, '');
                    setCustomVoiceServerUrl(trimmed);
                    setCustomServerUrlState(trimmed);
                    setTestingServer(true);
                    try {
                      const info = await testCustomVoiceServer(trimmed);
                      if (info.ready === false) {
                        setServerStatusLabel('Memuat Model AI...');
                        showToast(
                          'Server Colab terhubung, model AI sedang dimuat. Tunggu ~30 detik lalu klik Uji Koneksi lagi.',
                          'info'
                        );
                      } else {
                        setServerStatusLabel(`Terhubung (${info.model})`);
                        showToast(
                          `Server terhubung: ${info.model}${
                            info.device ? ` (${info.device})` : ''
                          }!`
                        );
                      }
                    } catch (err) {
                      setServerStatusLabel('Gagal Terhubung');
                      showToast(
                        err instanceof Error ? err.message : 'Koneksi server gagal.',
                        'error'
                      );
                    } finally {
                      setTestingServer(false);
                    }
                  }}
                  className="px-space-md py-space-sm rounded-xl border border-primary/40 text-primary hover:bg-primary/10 disabled:opacity-50 font-label-md text-label-md transition-colors shrink-0"
                >
                  {testingServer ? 'Menguji...' : 'Uji Koneksi'}
                </button>
                {customServerUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomVoiceServerUrl('');
                      setCustomServerUrlState('');
                      setServerStatusLabel('');
                      showToast('URL Server Kloning Gratis dihapus.');
                    }}
                    className="px-space-md py-space-sm rounded-xl border border-outline-variant/30 text-on-surface-variant hover:text-error hover:border-error/40 font-label-md text-label-md transition-colors shrink-0"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <div className="rounded-lg bg-surface-container p-space-sm border border-outline-variant/15 mt-space-xs flex flex-col gap-space-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
                  <div>
                    <p className="font-label-sm text-label-sm text-on-surface">
                      Cara Paling Mudah (Gratis via Google Colab GPU T4):
                    </p>
                    <p className="font-label-sm text-label-sm text-on-surface-variant">
                      Unduh notebook siap pakai, unggah ke colab.research.google.com (Upload notebook), pilih T4 GPU, jalankan selnya, lalu tempel URL yang muncul ke kotak di atas.
                    </p>
                  </div>
                  <a
                    href="/KlikVoice_Colab_Server.ipynb"
                    download="KlikVoice_Colab_Server.ipynb"
                    className="inline-flex items-center justify-center gap-1.5 px-space-md py-space-xs rounded-xl bg-surface-container-high hover:bg-surface-bright text-tertiary border border-tertiary/30 font-label-md text-label-md transition-colors shrink-0"
                  >
                    <span className="material-symbols-outlined text-title-sm">
                      download
                    </span>
                    <span>Unduh Notebook Colab (.ipynb)</span>
                  </a>
                </div>
                <code className="block text-[11px] leading-relaxed text-on-surface-variant font-mono break-all pt-1 border-t border-outline-variant/15">
                  Lokal PC: pip install chatterbox-tts fastapi uvicorn python-multipart torchaudio soundfile &amp;&amp; python server/klikvoice_clone_server.py
                </code>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (5 Cols) */}
        <div className="xl:col-span-5 flex flex-col gap-space-lg">
          {/* Card 3: Informasi Akun */}
          <div className="rounded-xl bg-surface-container-low p-space-lg flex flex-col gap-space-md shadow-sm border border-outline-variant/20">
            <div className="flex items-center gap-space-sm">
              <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-title-md">
                  shield
                </span>
              </div>
              <div className="flex flex-col">
                <h2 className="font-title-md text-title-md text-on-surface">
                  Informasi Akun
                </h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Detail spesifikasi lisensi dan status sistem Anda saat ini.
                </p>
              </div>
            </div>

            <div className="flex flex-col divide-y divide-outline-variant/15 rounded-xl bg-surface-container/40 border border-outline-variant/15 overflow-hidden">
              <div className="flex items-center justify-between p-space-md hover:bg-surface-container/60 transition-colors">
                <div className="flex flex-col">
                  <span className="font-label-md text-label-md text-on-surface-variant">
                    Nama Aplikasi
                  </span>
                  <span className="font-title-md text-title-md text-on-surface">
                    KLIKVOICE
                  </span>
                </div>
                <span className="px-space-sm py-0.5 rounded-full bg-surface-container-highest text-secondary-fixed font-label-sm text-label-sm border border-secondary-fixed/20">
                  v2.4 Neural Core
                </span>
              </div>

              <div className="flex items-center justify-between p-space-md hover:bg-surface-container/60 transition-colors">
                <div className="flex flex-col">
                  <span className="font-label-md text-label-md text-on-surface-variant">
                    Jenis Akun
                  </span>
                  <span className="font-title-md text-title-md text-on-surface">
                    Pengguna Studio
                  </span>
                </div>
                <div className="flex items-center gap-1.5 px-space-sm py-0.5 rounded-full bg-primary-container text-on-primary-container font-label-sm text-label-sm shadow-[0_0_12px_rgba(124,58,237,0.35)]">
                  <span className="material-symbols-outlined text-xs">
                    workspace_premium
                  </span>
                  <span>{profile.roleLabel} Aktif</span>
                </div>
              </div>

              <div className="flex flex-col gap-1 p-space-md hover:bg-surface-container/60 transition-colors">
                <span className="font-label-md text-label-md text-on-surface-variant">
                  Status Lisensi
                </span>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-tertiary shrink-0" />
                  <span className="font-body-md text-body-md text-on-surface">
                    {profile.licenseStatus}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between p-space-md hover:bg-surface-container/60 transition-colors">
                <div className="flex flex-col">
                  <span className="font-label-md text-label-md text-on-surface-variant">
                    ID Pengguna
                  </span>
                  <span className="font-label-lg text-label-lg text-on-surface tracking-wider font-mono">
                    {profile.userId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyId}
                  title="Salin ID"
                  className="p-2 rounded-xl bg-surface-container-high text-on-surface-variant hover:text-on-surface hover:bg-surface-bright transition-all"
                >
                  <span className="material-symbols-outlined text-title-md">
                    {copied ? 'check' : 'content_copy'}
                  </span>
                </button>
              </div>
            </div>

            {/* Quota & Storage Card */}
            <div className="flex flex-col gap-space-md p-space-md rounded-xl bg-surface-container-high/40 border border-outline-variant/20">
              <span className="font-label-md text-label-md text-on-surface uppercase tracking-wider">
                Pemakaian Sumber Daya Studio
              </span>

              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between font-label-sm text-label-sm">
                  <span className="text-on-surface-variant">
                    Kapasitas Slot Model Suara
                  </span>
                  <span className="text-on-surface tnum">
                    {voices.length} dari {maxVoices} Slot Digunakan
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary-container to-secondary rounded-full transition-all duration-500"
                    style={{ width: `${slotPercent}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between font-label-sm text-label-sm">
                  <span className="text-on-surface-variant">
                    Penyimpanan Audio Cloud
                  </span>
                  <span className="text-on-surface tnum">
                    {totalStorageGb} GB / {profile.storageQuotaGb || 10} GB Digunakan ({storagePercent}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
                  <div
                    className="h-full bg-tertiary rounded-full transition-all duration-500"
                    style={{ width: `${storagePercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Enterprise Security Note */}
            <div className="flex items-start gap-space-sm p-space-sm rounded-xl bg-surface-container/30 border border-outline-variant/10 text-on-surface-variant">
              <span className="material-symbols-outlined text-tertiary text-title-md shrink-0 mt-0.5">
                lock
              </span>
              <p className="font-body-sm text-body-sm leading-relaxed">
                Data biometrik suara dan profil Anda dienkripsi end-to-end berstandar enterprise dengan sertifikasi isolasi data neural.
              </p>
            </div>
          </div>

          {/* Banner Upgrade Cepat */}
          <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-primary-container/20 via-surface-container-low to-secondary-container/10 p-space-md border border-primary-container/30 flex items-center justify-between gap-space-sm">
            <div className="flex items-center gap-space-sm">
              <div className="w-10 h-10 rounded-xl bg-primary-container/40 flex items-center justify-center text-primary shrink-0">
                <span className="material-symbols-outlined text-title-md">
                  auto_mode
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-title-md text-title-md text-on-surface">
                  Butuh Kuota Tambahan?
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Tambah 10 slot klon suara instan.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                showToast(
                  'Paket ekspansi slot tersedia pada versi Cloud Studio penuh.',
                  'info'
                )
              }
              className="px-space-md py-1.5 rounded-xl bg-surface-container-high text-primary hover:bg-surface-bright font-label-md text-label-md transition-colors border border-outline-variant/20 whitespace-nowrap"
            >
              Ekspansi
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="relative z-10 pt-space-lg border-t border-outline-variant/20 flex flex-col-reverse sm:flex-row items-center justify-between gap-space-md">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-space-md">
          <div className="flex items-center gap-space-xs text-on-surface-variant font-body-sm text-body-sm">
            <span className="material-symbols-outlined text-sm text-primary">
              history
            </span>
            <span>Terakhir diperbarui: {profile.lastUpdated}</span>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-space-md py-1.5 rounded-xl bg-error-container/20 hover:bg-error-container/35 text-error font-label-md text-label-md transition-colors border border-error/25"
          >
            <span className="material-symbols-outlined text-body-lg">
              logout
            </span>
            <span>Keluar dari Akun</span>
          </button>
        </div>
        <div className="flex items-center gap-space-sm w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={handleCancel}
            className="flex-1 sm:flex-initial px-space-lg py-2.5 rounded-xl bg-surface-container-high text-on-surface-variant hover:text-on-surface hover:bg-surface-bright transition-all font-label-lg text-label-lg border border-outline-variant/30 text-center"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="flex-1 sm:flex-initial px-space-xl py-2.5 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container text-white font-label-lg text-label-lg shadow-[0_4px_20px_rgba(124,58,237,0.35)] hover:shadow-[0_6px_28px_rgba(124,58,237,0.5)] hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <span
              className={`material-symbols-outlined text-title-md ${
                isSaving ? 'animate-spin' : ''
              }`}
            >
              {isSaving ? 'progress_activity' : 'check_circle'}
            </span>
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
