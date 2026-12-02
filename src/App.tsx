import React from 'react';
import { VoxMasterProvider, useVoxMaster } from './context/VoxMasterContext';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { BuatMasterSuaraPage } from './pages/BuatMasterSuaraPage';
import { KoleksiSuaraPage } from './pages/KoleksiSuaraPage';
import { StudioVoiceOverPage } from './pages/StudioVoiceOverPage';
import { RiwayatHasilPage } from './pages/RiwayatHasilPage';
import { PengaturanPage } from './pages/PengaturanPage';
import { LoginPage } from './pages/LoginPage';
import { APP_LOGO_URL } from './data/mockData';
import { SafeImage } from './components/SafeImage';
import {
  isSupabaseConfigured,
  missingSupabaseVars,
} from './lib/supabase';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl bg-surface-container-low border border-error/30 p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <SafeImage
                src={APP_LOGO_URL}
                alt="KlikVoice"
                className="h-12 w-12 rounded-xl object-cover"
                isLogo
              />
              <div>
                <h1 className="font-title-md text-title-md text-on-surface">
                  Terjadi Kesalahan Aplikasi
                </h1>
                <p className="font-body-sm text-body-sm text-error">
                  {this.state.error.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-lg"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const PageRouter: React.FC = () => {
  const { currentPage } = useVoxMaster();

  switch (currentPage) {
    case 'dashboard':
      return <DashboardPage />;
    case 'buat-master-suara':
      return <BuatMasterSuaraPage />;
    case 'koleksi-suara':
      return <KoleksiSuaraPage />;
    case 'studio-voice-over':
      return <StudioVoiceOverPage />;
    case 'riwayat-hasil':
      return <RiwayatHasilPage />;
    case 'pengaturan':
      return <PengaturanPage />;
    default:
      return <DashboardPage />;
  }
};

const AppShell: React.FC = () => {
  const { isAuthenticated, isAuthLoading } = useVoxMaster();

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-xl w-full rounded-2xl bg-surface-container-low border border-primary-container/35 p-6 sm:p-8 flex flex-col gap-5 shadow-2xl">
          <div className="flex items-center gap-4">
            <SafeImage
              src={APP_LOGO_URL}
              alt="KlikVoice"
              className="h-14 w-14 rounded-2xl object-cover shrink-0"
              isLogo
            />
            <div className="flex flex-col">
              <span className="font-title-md text-title-md text-on-surface uppercase tracking-wide">
                KLIKVOICE
              </span>
              <span className="font-label-sm text-label-sm text-primary uppercase tracking-wider">
                Konfigurasi Supabase Belum Lengkap
              </span>
            </div>
          </div>

          <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
            Aplikasi belum dapat terhubung ke database karena variabel lingkungan berikut belum terbaca pada build ini:
          </p>

          <div className="rounded-xl bg-surface-container p-4 border border-outline-variant/20 flex flex-col gap-2">
            {missingSupabaseVars.map((varName) => (
              <div
                key={varName}
                className="flex items-center gap-2 font-mono text-body-sm text-error"
              >
                <span className="material-symbols-outlined text-title-md">
                  warning
                </span>
                <span>{varName}</span>
              </div>
            ))}
          </div>

          <div className="text-body-sm text-on-surface-variant space-y-1.5">
            <p className="font-label-md text-on-surface">
              Langkah perbaikan di Vercel:
            </p>
            <p>
              1. Buka <strong>Project Settings → Environment Variables</strong> (scroll ke bawah di menu kiri Settings).
            </p>
            <p>
              2. Tambahkan variabel di atas sesuai isi file <code>.env</code>, centang <strong>Production</strong>, lalu klik <strong>Save</strong>.
            </p>
            <p>
              3. Buka tab <strong>Deployments</strong> → <strong>Redeploy</strong>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center gap-4 p-6">
        <SafeImage
          src={APP_LOGO_URL}
          alt="KlikVoice"
          className="h-16 w-16 rounded-2xl object-cover shadow-[0_0_28px_rgba(124,58,237,0.45)] animate-pulse"
          isLogo
        />
        <div className="flex items-center gap-2 text-on-surface-variant font-label-md">
          <span className="material-symbols-outlined animate-spin text-primary">
            progress_activity
          </span>
          <span>Memeriksa sesi Supabase...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <Layout>
      <PageRouter />
    </Layout>
  );
};

export function App() {
  return (
    <AppErrorBoundary>
      <VoxMasterProvider>
        <AppShell />
      </VoxMasterProvider>
    </AppErrorBoundary>
  );
}

export default App;
