import React, { useState } from 'react';
import { APP_LOGO_URL } from '../data/mockData';
import { useVoxMaster } from '../context/VoxMasterContext';
import { SafeImage } from '../components/SafeImage';

export const LoginPage: React.FC = () => {
  const { login, register, showToast, toast } = useVoxMaster();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (mode === 'register' && !fullName.trim()) {
      setErrorMsg('Masukkan nama lengkap Anda untuk mendaftar.');
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }

    if (mode === 'register' && password !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await login({ email, password });
        if (res.error) {
          setErrorMsg(res.error);
        }
      } else {
        const res = await register({ fullName, email, password });
        if (res.error) {
          setErrorMsg(res.error);
        } else if (res.needsConfirmation) {
          setInfoMsg(
            'Pendaftaran berhasil! Silakan periksa kotak masuk email Anda untuk konfirmasi sebelum masuk.'
          );
          setMode('login');
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface relative overflow-hidden flex items-center justify-center p-4 sm:p-6 lg:p-8">
      {/* Ambient Futuristic Studio Glows */}
      <div className="pointer-events-none absolute -top-32 -left-24 w-96 h-96 rounded-full bg-primary-container/20 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 w-96 h-96 rounded-full bg-secondary-container/20 blur-[130px]" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full bg-tertiary/5 blur-[140px]" />

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden bg-surface-container-low border border-outline-variant/25 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)]">
        {/* Left Brand & Studio Preview Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-surface-container via-surface-container-low to-surface-container-lowest p-6 sm:p-8 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-outline-variant/20 relative overflow-hidden">
          <div className="absolute -right-16 -top-16 w-48 h-48 rounded-full bg-primary-container/20 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col gap-6">
            {/* Brand Logo */}
            <div className="flex items-center gap-4">
              <SafeImage
                src={APP_LOGO_URL}
                alt="KlikVoice Logo"
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover shadow-[0_8px_28px_rgba(124,58,237,0.45)] border border-primary-container/30 shrink-0"
                isLogo
              />
              <div className="flex flex-col">
                <span className="font-headline-sm text-headline-sm text-on-surface tracking-wide uppercase">
                  KLIKVOICE
                </span>
                <span className="font-label-sm text-label-sm text-primary uppercase tracking-wider">
                  Studio Suara AI
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high w-fit border border-outline-variant/20">
                <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
                <span className="font-label-sm text-label-sm text-tertiary uppercase tracking-wider">
                  v2.4 Neural Core • Supabase Cloud
                </span>
              </div>
              <h1 className="font-headline-md sm:font-headline-lg sm:text-headline-lg text-on-surface tracking-tight">
                Studio Voice Over &amp; Kloning Suara Presisi
              </h1>
              <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                Buat master suara AI Anda sendiri, atur intonasi &amp; ekspresi, lalu hasilkan voice over berkualitas broadcast 48kHz yang tersimpan aman di cloud.
              </p>
            </div>

            {/* Mini Spectral Preview Card */}
            <div className="hidden sm:flex flex-col gap-3 p-4 rounded-xl bg-surface-container border border-outline-variant/15">
              <div className="flex items-center justify-between text-label-sm font-label-sm">
                <span className="text-primary flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-body-md">
                    graphic_eq
                  </span>
                  Spektrum Neural 48kHz
                </span>
                <span className="text-tertiary tnum">99.8% Akurat</span>
              </div>
              <div className="flex items-center justify-between gap-1 h-10">
                {[30, 55, 85, 60, 95, 72, 48, 88, 100, 64, 42, 76, 90, 52, 35, 68, 84, 45].map(
                  (h, i) => (
                    <span
                      key={i}
                      style={{ height: `${h}%` }}
                      className={`flex-1 rounded-full ${
                        i % 3 === 0
                          ? 'bg-tertiary'
                          : i % 3 === 1
                          ? 'bg-secondary'
                          : 'bg-primary-container'
                      }`}
                    />
                  )
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {['Kloning Master', 'TTS Studio', 'WAV & MP3'].map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Ethics & Security Footer */}
          <div className="relative z-10 flex items-start gap-2.5 text-on-surface-variant pt-2 border-t border-outline-variant/15">
            <span className="material-symbols-outlined text-tertiary text-title-md shrink-0 mt-0.5">
              verified_user
            </span>
            <p className="font-body-sm text-body-sm leading-relaxed">
              Kloning suara dilindungi autentikasi Supabase dan wajib menyertakan persetujuan pemilik suara.
            </p>
          </div>
        </div>

        {/* Right Authentication Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center gap-6 bg-surface-container-low">
          {/* Mode Switcher */}
          <div className="flex flex-col gap-4">
            <div className="inline-grid grid-cols-2 p-1 rounded-xl bg-surface-container w-full sm:w-fit border border-outline-variant/15">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`px-6 py-2 rounded-lg font-label-lg text-label-lg transition-all ${
                  mode === 'login'
                    ? 'bg-primary-container text-on-primary-container shadow-[0_2px_12px_rgba(124,58,237,0.35)]'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`px-6 py-2 rounded-lg font-label-lg text-label-lg transition-all ${
                  mode === 'register'
                    ? 'bg-primary-container text-on-primary-container shadow-[0_2px_12px_rgba(124,58,237,0.35)]'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Daftar Akun
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <h2 className="font-headline-sm sm:font-headline-md sm:text-headline-md text-on-surface">
                {mode === 'login'
                  ? 'Selamat Datang Kembali'
                  : 'Buat Akun Studio Baru'}
              </h2>
              <p className="font-body-md text-body-md text-on-surface-variant">
                {mode === 'login'
                  ? 'Masuk dengan akun Supabase Anda untuk mengakses master suara & riwayat.'
                  : 'Daftarkan akun baru untuk menyimpan master suara dan hasil voice over Anda.'}
              </p>
            </div>
          </div>

          {/* Info Banner */}
          {infoMsg && (
            <div className="p-3 rounded-xl bg-tertiary-container/30 border border-tertiary/40 text-tertiary flex items-center gap-2 font-body-sm text-body-sm">
              <span className="material-symbols-outlined text-title-md shrink-0">
                mark_email_read
              </span>
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-error-container/30 border border-error/40 text-error flex items-center gap-2 font-body-sm text-body-sm">
              <span className="material-symbols-outlined text-title-md shrink-0">
                error
              </span>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {mode === 'register' && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="login-fullname"
                  className="font-label-lg text-label-lg text-on-surface"
                >
                  Nama Lengkap
                </label>
                <div className="relative flex items-center">
                  <span className="material-symbols-outlined absolute left-3.5 text-on-surface-variant text-title-md pointer-events-none">
                    person
                  </span>
                  <input
                    id="login-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Abdul Kodir"
                    className="w-full bg-surface-container border border-outline-variant/30 rounded-xl pl-11 pr-4 py-3 font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 transition-all"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-email"
                className="font-label-lg text-label-lg text-on-surface"
              >
                Alamat Email
              </label>
              <div className="relative flex items-center">
                <span className="material-symbols-outlined absolute left-3.5 text-on-surface-variant text-title-md pointer-events-none">
                  mail
                </span>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full bg-surface-container border border-outline-variant/30 rounded-xl pl-11 pr-4 py-3 font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 transition-all"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-password"
                className="font-label-lg text-label-lg text-on-surface"
              >
                Kata Sandi
              </label>
              <div className="relative flex items-center">
                <span className="material-symbols-outlined absolute left-3.5 text-on-surface-variant text-title-md pointer-events-none">
                  lock
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full bg-surface-container border border-outline-variant/30 rounded-xl pl-11 pr-12 py-3 font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={
                    showPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Tampilkan kata sandi'
                  }
                  className="absolute right-3 text-on-surface-variant hover:text-on-surface p-1"
                >
                  <span className="material-symbols-outlined text-title-md">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="login-confirm"
                  className="font-label-lg text-label-lg text-on-surface"
                >
                  Konfirmasi Kata Sandi
                </label>
                <div className="relative flex items-center">
                  <span className="material-symbols-outlined absolute left-3.5 text-on-surface-variant text-title-md pointer-events-none">
                    lock_reset
                  </span>
                  <input
                    id="login-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full bg-surface-container border border-outline-variant/30 rounded-xl pl-11 pr-4 py-3 font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 transition-all"
                  />
                </div>
              </div>
            )}

            {mode === 'login' && (
              <div className="flex items-center justify-between text-body-sm">
                <label className="flex items-center gap-2 cursor-pointer text-on-surface-variant select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded accent-primary-container cursor-pointer"
                  />
                  <span>Ingat sesi saya</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      'Silakan hubungi admin atau gunakan reset kata sandi melalui dashboard Auth Supabase.',
                      'info'
                    )
                  }
                  className="text-primary hover:underline font-label-md"
                >
                  Lupa kata sandi?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 w-full min-h-[48px] py-3 px-6 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container text-white font-title-md text-title-md flex items-center justify-center gap-2 shadow-[0_4px_24px_rgba(124,58,237,0.4)] hover:shadow-[0_6px_30px_rgba(124,58,237,0.55)] hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-title-md ${
                  isSubmitting ? 'animate-spin' : ''
                }`}
              >
                {isSubmitting
                  ? 'progress_activity'
                  : mode === 'login'
                  ? 'login'
                  : 'person_add'}
              </span>
              <span>
                {isSubmitting
                  ? 'Menghubungkan ke Supabase...'
                  : mode === 'login'
                  ? 'Masuk ke Studio'
                  : 'Daftar & Masuk Studio'}
              </span>
            </button>
          </form>

          <div className="pt-4 border-t border-outline-variant/15 flex flex-col sm:flex-row items-center justify-between gap-2 text-body-sm text-on-surface-variant">
            <span>KlikVoice — Studio Suara AI</span>
            <span className="font-label-sm text-outline">
              Hak Cipta © bangQo - 2026
            </span>
          </div>
        </div>
      </div>

      {/* Toast on Login Page */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 right-4 sm:right-6 z-50 flex items-center gap-space-sm px-space-md py-space-sm rounded-xl bg-surface-container-high text-on-surface border shadow-2xl backdrop-blur-xl ${
            toast.type === 'error'
              ? 'border-error/40'
              : 'border-primary-container/50'
          }`}
        >
          <span
            className={`material-symbols-outlined ${
              toast.type === 'error' ? 'text-error' : 'text-tertiary'
            }`}
          >
            {toast.type === 'error' ? 'error' : 'check_circle'}
          </span>
          <span className="font-body-md text-body-md">{toast.message}</span>
        </div>
      )}
    </div>
  );
};
