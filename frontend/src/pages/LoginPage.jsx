import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Lock, User, LogIn, Eye, EyeOff, UserPlus, MapPin } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { getErrorMessage } from '@/utils/request';

const DEMO_ACCOUNTS = [
  { label: 'Owner', username: 'owner', password: 'owner123' },
  { label: 'Admin', username: 'admin', password: 'admin' },
  { label: 'Tentor', username: 'guru1', password: 'guru123' },
  { label: 'Orang Tua', username: 'ortu1', password: 'ortu123' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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
            BHC COURSE
          </h1>
          <p className="text-xs text-slate-500 mt-1">Sistem Manajemen Bimbel & Portal Orang Tua</p>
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

        <div className="mt-5 pt-4 border-t border-slate-100">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider text-center mb-2.5">
            Akun Demo Cepat
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.username}
                type="button"
                onClick={() => {
                  setUsername(acc.username);
                  setPassword(acc.password);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:border-orange-400/50 hover:bg-amber-50/60 text-xs font-semibold text-slate-700 transition-colors"
              >
                {acc.label}
              </button>
            ))}
          </div>
          <div className="mt-4 text-center">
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
      </div>
    </div>
  );
}
