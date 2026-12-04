import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  User,
  AtSign,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  Users,
  GraduationCap,
  CheckCircle2,
  ArrowLeft,
  MapPin,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { getErrorMessage } from '@/utils/request';

function getPasswordStrength(password) {
  if (!password) return { score: 0, label: '', color: 'bg-slate-200' };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password)) score += 1;
  if (password.length >= 10 || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Lemah', color: 'bg-rose-500', text: 'text-rose-600' };
  if (score === 2) return { score: 2, label: 'Sedang', color: 'bg-amber-500', text: 'text-amber-600' };
  return { score: 3, label: 'Kuat', color: 'bg-emerald-500', text: 'text-emerald-600' };
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState('ortu');
  const [form, setForm] = useState({
    nama: '',
    username: '',
    no_hp: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pendingSuccess, setPendingSuccess] = useState(false);

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);
  const passwordMismatch = Boolean(form.confirmPassword) && form.password !== form.confirmPassword;

  const handleChange = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: field === 'username' ? value.replace(/\s+/g, '').toLowerCase() : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nama = form.nama.trim();
    const username = form.username.trim().toLowerCase();
    const noHp = form.no_hp.trim();
    const email = form.email.trim();

    if (nama.length < 2) {
      toast.error('Nama lengkap minimal 2 karakter');
      return;
    }
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
      toast.error('Username wajib 3-40 karakter (huruf, angka, titik, underscore, atau strip)');
      return;
    }
    if (!noHp || noHp.replace(/\D/g, '').length < 9) {
      toast.error('Nomor WhatsApp aktif wajib diisi dengan benar');
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Format email tidak valid');
      return;
    }
    if (form.password.length < 6) {
      toast.error('Password minimal 6 karakter');
      return;
    }
    if (form.password !== form.confirmPassword) {
      toast.error('Konfirmasi password tidak cocok');
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        role,
        nama,
        username,
        no_hp: noHp,
        email,
        password: form.password,
      });

      if (result.requiresApproval) {
        setPendingSuccess(true);
        toast.success('Pendaftaran Tentor berhasil dikirim!');
      } else {
        toast.success(`Selamat datang di BHC COURSE, ${result.user?.nama || nama}!`);
        navigate('/ortu', { replace: true });
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Registrasi gagal'));
    } finally {
      setSubmitting(false);
    }
  };

  if (pendingSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-50 via-amber-50/40 to-orange-50/30">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/80 p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">Pendaftaran Tentor Terkirim</h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Akun atas nama <strong className="text-slate-900">{form.nama}</strong> (@{form.username}) telah terdaftar dan
            sedang menunggu aktivasi oleh <strong>Owner / Admin BHC COURSE</strong>.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              to="/login"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-bold shadow-sm transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali ke Halaman Masuk
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 py-8 bg-gradient-to-br from-slate-50 via-amber-50/40 to-orange-50/30">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-xl border border-slate-200/80 p-6 sm:p-8">
        <div className="text-center mb-6">
          <img
            src="/logo.png"
            alt="BHC COURSE"
            className="w-20 h-20 rounded-2xl object-contain bg-white p-1 mx-auto border border-slate-100 shadow-xs"
          />
          <h1 className="text-xl font-extrabold text-slate-900 mt-3 tracking-tight">Daftar Akun BHC COURSE</h1>
          <p className="text-xs text-slate-500 mt-1">Brilliant House Course • Sistem Manajemen Bimbel & Portal Orang Tua</p>
        </div>

        {/* Pilihan Role */}
        <div className="mb-5">
          <label className="block text-xs font-semibold text-slate-700 mb-2">Daftar Sebagai</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setRole('ortu')}
              className={`text-left p-3 rounded-2xl border transition-all flex items-start gap-3 ${
                role === 'ortu'
                  ? 'border-[#EA580C] bg-amber-50/70 ring-2 ring-orange-500/20'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  role === 'ortu' ? 'bg-[#EA580C] text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                <Users className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">Orang Tua / Wali</p>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">Langsung aktif & pantau perkembangan anak</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRole('guru')}
              className={`text-left p-3 rounded-2xl border transition-all flex items-start gap-3 ${
                role === 'guru'
                  ? 'border-[#EA580C] bg-amber-50/70 ring-2 ring-orange-500/20'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  role === 'guru' ? 'bg-[#EA580C] text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">Tentor / Pengajar</p>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">Menunggu verifikasi Owner / Admin</p>
              </div>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Lengkap <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={form.nama}
                  onChange={(e) => handleChange('nama', e.target.value)}
                  placeholder="Nama lengkap"
                  className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={form.username}
                  onChange={(e) => handleChange('username', e.target.value)}
                  placeholder="contoh: budi.santoso"
                  className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                No. WhatsApp <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={form.no_hp}
                  onChange={(e) => handleChange('no_hp', e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email (Opsional)</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  placeholder="email@contoh.com"
                  className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => handleChange('password', e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
                required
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
            {form.password && (
              <div className="mt-2 flex items-center gap-2">
                <div className="flex-1 grid grid-cols-3 gap-1">
                  {[1, 2, 3].map((step) => (
                    <div
                      key={step}
                      className={`h-1.5 rounded-full transition-colors ${
                        strength.score >= step ? strength.color : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
                <span className={`text-[11px] font-semibold ${strength.text}`}>{strength.label}</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Konfirmasi Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showConfirm ? 'text' : 'password'}
                value={form.confirmPassword}
                onChange={(e) => handleChange('confirmPassword', e.target.value)}
                placeholder="Ulangi password"
                className={`w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border focus:outline-none focus:ring-2 ${
                  passwordMismatch
                    ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                    : 'border-slate-200 focus:ring-orange-500/20 focus:border-[#EA580C]'
                }`}
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Toggle confirm password"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {passwordMismatch && <p className="text-[11px] text-rose-600 mt-1">Konfirmasi password tidak cocok</p>}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-bold shadow-sm disabled:opacity-60 transition-all"
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? 'Memproses Pendaftaran...' : 'Daftar Sekarang'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-100 text-center space-y-2">
          <p className="text-xs text-slate-600">
            Sudah punya akun?{' '}
            <Link to="/login" className="font-bold text-[#EA580C] hover:underline">
              Masuk di sini
            </Link>
          </p>
          <a
            href="https://maps.app.goo.gl/B4EfHU27XQb6sezc8"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-[#EA580C]"
          >
            <MapPin className="w-3 h-3" />
            Wonorejo, Kec. Kencong, Kab. Jember
          </a>
        </div>
      </div>
    </div>
  );
}
