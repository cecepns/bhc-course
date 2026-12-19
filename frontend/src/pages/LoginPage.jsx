import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Lock, User, LogIn, Eye, EyeOff, UserPlus, MapPin, X, MessageCircle } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet } from '@/utils/request';
import { buildWhatsAppUrl } from '@/utils/format';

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
                  <MessageCircle className="w-3 h-3" />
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
                  <MessageCircle className="w-3 h-3" />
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
