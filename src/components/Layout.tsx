import React, { useState } from 'react';
import { APP_LOGO_URL } from '../data/mockData';
import { useVoxMaster } from '../context/VoxMasterContext';
import { PageId } from '../types/voxmaster';
import { SafeImage } from './SafeImage';

interface NavItem {
  id: PageId;
  label: string;
  shortLabel: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Beranda', icon: 'dashboard' },
  { id: 'buat-master-suara', label: 'Buat Master Suara', shortLabel: 'Buat', icon: 'mic' },
  { id: 'koleksi-suara', label: 'Koleksi Suara', shortLabel: 'Koleksi', icon: 'library_music' },
  { id: 'studio-voice-over', label: 'Studio Voice Over', shortLabel: 'Studio', icon: 'tune' },
  { id: 'riwayat-hasil', label: 'Riwayat Hasil', shortLabel: 'Riwayat', icon: 'history' },
  { id: 'pengaturan', label: 'Pengaturan', shortLabel: 'Atur', icon: 'settings' },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentPage, navigate, profile, toast, voices, history, logout } = useVoxMaster();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const handleNavClick = (page: PageId) => {
    navigate(page);
    setMobileMenuOpen(false);
    setNotifOpen(false);
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/65 backdrop-blur-sm z-50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar (Fixed on Desktop, Slide-over Drawer on Mobile/Tablet) */}
      <aside
        className={`fixed left-0 top-0 h-full w-72 bg-surface-container-low z-50 flex flex-col justify-between p-gutter shadow-[0_1px_16px_rgba(0,0,0,0.35)] border-r border-outline-variant/15 transition-transform duration-300 ease-out lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col gap-space-lg">
          {/* Brand Logo Header */}
          <div className="flex items-center justify-between px-space-xs">
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="flex items-center gap-space-sm text-left group"
            >
              <SafeImage
                src={APP_LOGO_URL}
                alt="KlikVoice Logo"
                className="h-10 w-10 rounded-xl object-cover shadow-[0_0_16px_rgba(124,58,237,0.35)]"
                isLogo
              />
              <div className="flex flex-col">
                <span className="font-title-md text-title-md text-on-surface tracking-wide uppercase group-hover:text-primary transition-colors">
                  KLIKVOICE
                </span>
                <span className="font-label-sm text-label-sm text-primary uppercase tracking-wider">
                  Studio Suara AI
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface"
              aria-label="Tutup Menu"
            >
              <span className="material-symbols-outlined text-title-md">close</span>
            </button>
          </div>

          {/* Navigation Menu */}
          <nav className="flex flex-col gap-space-xs" aria-label="Navigasi Utama">
            {NAV_ITEMS.map((item) => {
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-space-sm px-space-md py-2.5 rounded-xl transition-all duration-200 text-left w-full ${
                    isActive
                      ? 'bg-primary-container text-on-primary-container font-title-md text-title-md shadow-[0_4px_20px_rgba(124,58,237,0.35)]'
                      : 'font-label-lg text-label-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Profile & Logout Card */}
        <div className="flex flex-col gap-space-xs">
          <button
            type="button"
            onClick={() => handleNavClick('pengaturan')}
            className="p-space-md rounded-xl bg-surface-container hover:bg-surface-container-high transition-colors flex items-center justify-between shadow-[0_1px_8px_rgba(0,0,0,0.2)] text-left w-full"
          >
            <div className="flex items-center gap-space-sm min-w-0">
              <SafeImage
                src={profile.avatarUrl}
                alt={profile.fullName}
                fallbackLabel={profile.fullName}
                className="w-9 h-9 rounded-full object-cover shrink-0"
              />
              <div className="flex flex-col min-w-0">
                <span className="font-label-lg text-label-lg text-on-surface truncate">
                  {profile.displayName}
                </span>
                <span className="font-label-sm text-label-sm text-primary truncate">
                  {profile.roleLabel}
                </span>
              </div>
            </div>
            <span className="material-symbols-outlined text-tertiary text-title-md shrink-0">
              verified
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              logout();
            }}
            className="w-full px-space-md py-2 rounded-xl bg-surface-container/60 hover:bg-error-container/25 text-on-surface-variant hover:text-error font-label-md text-label-md flex items-center justify-center gap-space-xs transition-colors border border-outline-variant/15"
          >
            <span className="material-symbols-outlined text-title-md">
              logout
            </span>
            <span>Keluar / Menu Login</span>
          </button>

          <p className="text-center font-label-sm text-label-sm text-outline pt-1">
            © bangQo - 2026
          </p>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="lg:pl-72 flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="fixed top-0 left-0 lg:left-72 right-0 h-16 bg-surface/80 backdrop-blur-xl z-40 px-4 sm:px-gutter border-b border-outline-variant/15 flex items-center justify-between gap-space-sm">
          <div className="flex items-center gap-space-sm min-w-0">
            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-on-surface hover:bg-surface-container-high transition-colors shrink-0"
              aria-label="Buka Menu Navigasi"
            >
              <span className="material-symbols-outlined text-headline-sm">menu</span>
            </button>

            {/* Mobile compact brand */}
            <div className="flex lg:hidden items-center gap-2 min-w-0">
              <SafeImage
                src={APP_LOGO_URL}
                alt="KlikVoice"
                className="h-8 w-8 rounded-lg object-cover shrink-0 shadow-[0_0_12px_rgba(124,58,237,0.3)]"
                isLogo
              />
              <span className="font-title-md text-title-md text-on-surface tracking-wide uppercase truncate">
                KLIKVOICE
              </span>
            </div>

            {/* Desktop Engine Status */}
            <div className="hidden lg:flex items-center gap-space-xs text-on-surface-variant font-label-md text-label-md">
              <span className="material-symbols-outlined text-body-lg text-primary">
                graphic_eq
              </span>
              <span>Mesin AI Siap • Latensi Rendah 48kHz</span>
            </div>
          </div>

          <div className="flex items-center gap-space-sm sm:gap-space-md shrink-0">
            <div className="hidden md:flex items-center gap-space-xs px-space-sm py-space-xs rounded-full bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
              <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
              <span>GPU Cluster Aktif</span>
            </div>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative w-9 h-9 rounded-xl bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                aria-label="Notifikasi Studio"
              >
                <span className="material-symbols-outlined text-title-md">
                  notifications
                </span>
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary-container" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-xl bg-surface-container-high border border-outline-variant/30 shadow-2xl p-space-md z-50 flex flex-col gap-space-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-title-md text-title-md text-on-surface">
                      Aktivitas Studio
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-label-sm text-on-surface-variant hover:text-on-surface"
                    >
                      Tutup
                    </button>
                  </div>
                  <div className="flex flex-col gap-2 text-body-sm">
                    <div className="p-2.5 rounded-lg bg-surface-container">
                      <p className="text-on-surface font-medium">
                        {voices.length} Master Suara aktif & siap digunakan
                      </p>
                      <p className="text-on-surface-variant text-xs mt-0.5">
                        Mesin Neural Core v2.4 optimal
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-surface-container">
                      <p className="text-on-surface font-medium">
                        {history.length} Proyek Voice Over tersimpan
                      </p>
                      <p className="text-on-surface-variant text-xs mt-0.5">
                        Terakhir: {history[0]?.title || '-'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Header Profile Pill */}
            <button
              type="button"
              onClick={() => handleNavClick('pengaturan')}
              className="flex items-center gap-space-sm pl-space-xs hover:opacity-90 transition-opacity text-left"
            >
              <SafeImage
                src={profile.avatarUrl}
                alt={profile.fullName}
                fallbackLabel={profile.fullName}
                className="w-8 h-8 rounded-full object-cover"
              />
              <div className="hidden sm:flex flex-col">
                <span className="font-label-md text-label-md text-on-surface">
                  {profile.displayName}
                </span>
                <span className="font-label-sm text-label-sm text-primary">
                  {profile.roleLabel}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={logout}
              title="Keluar ke Menu Login"
              aria-label="Keluar ke Menu Login"
              className="w-9 h-9 rounded-xl bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-error-container/25 hover:text-error transition-colors"
            >
              <span className="material-symbols-outlined text-title-md">
                logout
              </span>
            </button>
          </div>
        </header>

        {/* Page Main Content */}
        <main className="w-full pt-16 pb-20 md:pb-6 bg-surface min-h-screen flex flex-col justify-between">
          <div className="flex-1">{children}</div>
          <footer className="px-4 sm:px-gutter py-4 border-t border-outline-variant/15 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-2 text-body-sm text-on-surface-variant max-w-7xl mx-auto w-full">
            <span>KlikVoice — Studio Suara AI</span>
            <span className="font-label-sm text-outline">
              Hak Cipta © bangQo - 2026
            </span>
          </footer>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (< md) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface-container-low/95 backdrop-blur-xl border-t border-outline-variant/20 px-1 py-1.5 grid grid-cols-6 gap-0.5"
        aria-label="Navigasi Mobile"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all ${
                isActive
                  ? 'bg-primary-container/25 text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span
                className="material-symbols-outlined text-[20px]"
                style={
                  isActive
                    ? { fontVariationSettings: "'FILL' 1" }
                    : undefined
                }
              >
                {item.icon}
              </span>
              <span className="text-[10px] font-semibold mt-0.5 truncate max-w-full">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Global Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-space-sm px-space-md py-space-sm rounded-xl bg-surface-container-high text-on-surface border shadow-2xl backdrop-blur-xl animate-[fadeIn_0.2s_ease-out] ${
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
