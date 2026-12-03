import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Lock, User, LogIn } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { getErrorMessage } from '@/utils/request';

const DEMO_ACCOUNTS = [
  { label: 'Owner', username: 'owner', password: 'owner123' },
  { label: 'Admin', username: 'admin', password: 'admin' },
  { label: 'Guru', username: 'guru1', password: 'guru123' },
  { label: 'Orang Tua', username: 'ortu1', password: 'ortu123' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectByRole = (role) => {
    if (role === 'guru') return '/guru/absensi';
    if (role === 'ortu') return '/ortu';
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
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-50 via-pink-50/30 to-slate-100">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/80 p-7 sm:p-8">
        <div className="text-center mb-6">
          <img
            src="/logo.jpeg"
            alt="Rumah Belajar Anak Hebat"
            className="w-20 h-20 rounded-2xl object-cover mx-auto border border-slate-100 shadow-xs"
          />
          <h1 className="text-xl font-extrabold text-slate-900 mt-4 tracking-tight">
            Rumah Belajar Anak Hebat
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
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#7C1248]/20 focus:border-[#7C1248]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#7C1248]/20 focus:border-[#7C1248]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#7C1248] hover:bg-[#640D39] text-white text-sm font-bold shadow-sm disabled:opacity-60 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            {submitting ? 'Memproses...' : 'Masuk'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100">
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
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:border-[#7C1248]/40 hover:bg-pink-50/40 text-xs font-semibold text-slate-700 transition-colors"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
