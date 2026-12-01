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
    <VoxMasterProvider>
      <AppShell />
    </VoxMasterProvider>
  );
}

export default App;
