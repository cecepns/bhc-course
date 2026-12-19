import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Lock, User, LogIn, Eye, EyeOff, UserPlus, MapPin, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet } from '@/utils/request';
import { buildWhatsAppUrl } from '@/utils/format';

function WhatsAppIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.77 14.08c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.14.11-1.84-.11-.42-.13-.97-.32-1.67-.62-2.94-1.27-4.86-4.23-5.01-4.43-.15-.2-1.2-1.6-1.2-3.05 0-1.45.76-2.16 1.03-2.46.27-.3.59-.37.79-.37.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.59.83 2.02.9 2.17.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.18-.31.39-.44.52-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.02 1.12.99 2.06 1.3 2.36 1.45.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.01.96.3.15.49.22.56.34.07.12.07.7-.17 1.38z" />
    </svg>
  );
}

function TikTokIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.29 0 .58.04.86.12V9.4a6.33 6.33 0 0 0-.86-.06A6.34 6.34 0 0 0 3 15.68 6.34 6.34 0 0 0 9.34 22a6.34 6.34 0 0 0 6.34-6.34V8.81a8.2 8.2 0 0 0 4.77 1.52V6.89c-.3 0-.59-.07-.86-.2z" />
    </svg>
  );
}

function InstagramIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.75A4 4 0 0 0 3.75 7.75v8.5a4 4 0 0 0 4 4h8.5a4 4 0 0 0 4-4v-8.5a4 4 0 0 0-4-4h-8.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.75a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5zm5.25-2.5a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3z" />
    </svg>
  );
}

function buildSocialUrl(raw, platform) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;
  const handle = val.replace(/^@/, '');
  if (platform === 'tiktok') return `https://www.tiktok.com/@${handle}`;
  return `https://www.instagram.com/${handle}`;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [branding, setBranding] = useState({});

  useEffect(() => {
    requestGet(API_ENDPOINTS.PUBLIC.BRANDING)
      .then((res) => setBranding(res.data || {}))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const checkStandalone = () =>
      Boolean(
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        window.navigator?.standalone === true
      );

    setIsInstalled(checkStandalone());

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setShowInstallGuide(false);
      toast.success('Aplikasi BHC COURSE berhasil terpasang!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowInstallGuide(true);
  };

  const redirectByRole = (role) => {
    if (role === 'guru') return '/guru/absensi';
    if (role === 'ortu' || role === 'siswa') return '/ortu';
    return '/dashboard';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      toast.error('Username dan password wajib diisi');
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(username.trim(), password);
      toast.success(`Selamat datang, ${user.nama}`);
      navigate(redirectByRole(user.role), { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Login gagal'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-50 via-amber-50/40 to-orange-50/30">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/80 p-7 sm:p-8">
        <div className="text-center mb-6">
          <img
            src="/logo.png"
            alt="BHC COURSE"
            className="w-24 h-24 rounded-2xl object-contain bg-white p-1 mx-auto border border-slate-100 shadow-xs"
          />
          <h1 className="text-xl font-extrabold text-slate-900 mt-4 tracking-tight">
            BHC Course
          </h1>
          <p className="text-xs font-semibold text-[#EA580C] italic mt-1">
            &ldquo;Achieve your Dream with Brilliant House Course&rdquo;
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Sistem Manajemen Bimbel, Siswa, dan Orangtua
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Toggle password"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-bold shadow-sm disabled:opacity-60 transition-all"
          >
            <LogIn className="w-4 h-4" />
            {submitting ? 'Memproses...' : 'Masuk'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <p className="text-xs text-slate-600">
            Belum punya akun?{' '}
            <Link to="/register" className="inline-flex items-center gap-1 font-bold text-[#EA580C] hover:underline">
              <UserPlus className="w-3.5 h-3.5" />
              Daftar Sekarang
            </Link>
          </p>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 text-center space-y-2.5">
          {(branding.wa_owner || branding.wa_admin || branding.sosmed_tiktok || branding.sosmed_instagram) && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {branding.wa_owner && (
                <a
                  href={buildWhatsAppUrl(branding.wa_owner, 'Halo Owner BHC Course')}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-semibold border border-emerald-200"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" />
                  WA Owner
                </a>
              )}
              {branding.wa_admin && (
                <a
                  href={buildWhatsAppUrl(branding.wa_admin, 'Halo Admin BHC Course')}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-semibold border border-emerald-200"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" />
                  WA Admin
                </a>
              )}
              {branding.sosmed_tiktok && (
                <a
                  href={buildSocialUrl(branding.sosmed_tiktok, 'tiktok')}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200 text-[11px] font-semibold border border-slate-200"
                >
                  <TikTokIcon className="w-3.5 h-3.5" />
                  TikTok
                </a>
              )}
              {branding.sosmed_instagram && (
                <a
                  href={buildSocialUrl(branding.sosmed_instagram, 'instagram')}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pink-50 text-pink-700 hover:bg-pink-100 text-[11px] font-semibold border border-pink-200"
                >
                  <InstagramIcon className="w-3.5 h-3.5" />
                  Instagram
                </a>
              )}
            </div>
          )}
          <a
            href="https://maps.app.goo.gl/B4EfHU27XQb6sezc8"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-[#EA580C]"
          >
            <MapPin className="w-3 h-3" />
            Lokasi BHC COURSE • Wonorejo, Kencong, Jember
          </a>
        </div>
      </div>

      {!isInstalled && (
        <button
          type="button"
          onClick={handleInstallClick}
          title="Install Aplikasi"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full bg-white/95 backdrop-blur px-4 py-2.5 shadow-lg border border-orange-200 hover:bg-orange-50 hover:border-orange-300 transition-all active:scale-95"
        >
          <img
            src="/logo.png"
            alt="Logo BHC COURSE"
            className="w-6 h-6 rounded-md object-contain"
          />
          <span className="text-xs sm:text-sm font-semibold text-slate-800">
            Install Aplikasi
          </span>
        </button>
      )}

      {showInstallGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
          onClick={() => setShowInstallGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt="Logo BHC COURSE"
                  className="w-8 h-8 rounded-lg object-contain border border-orange-100 bg-orange-50/40 p-1"
                />
                <h3 className="text-sm font-bold text-slate-900">Install Aplikasi</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                aria-label="Tutup panduan install"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
              <p>
                Jika popup install otomatis belum muncul di browser Anda, silakan pasang aplikasi secara manual:
              </p>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                <p>
                  <span className="font-semibold text-slate-800">Android (Chrome):</span> Tekan menu titik tiga (<span className="font-semibold">⋮</span>) di pojok kanan atas lalu pilih <span className="font-semibold">Tambahkan ke layar utama / Install app</span>.
                </p>
                <p>
                  <span className="font-semibold text-slate-800">iPhone / iPad (Safari):</span> Tekan ikon <span className="font-semibold">Share</span> di bawah layar lalu pilih <span className="font-semibold">Add to Home Screen</span>.
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Laptop / Desktop:</span> Klik ikon <span className="font-semibold">Install</span> di ujung kanan address bar browser.
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#FF7B00] to-[#EA580C] hover:brightness-105"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
