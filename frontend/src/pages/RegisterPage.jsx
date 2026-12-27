import { useEffect, useMemo, useState } from 'react';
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
  BookOpen,
  CheckCircle2,
  ArrowLeft,
  MapPin,
  Search,
  Check,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet } from '@/utils/request';
import { formatRupiah } from '@/utils/format';

const KELAS_OPTIONS = [
  'PAUD',
  'TK',
  '1 SD',
  '2 SD',
  '3 SD',
  '4 SD',
  '5 SD',
  '6 SD',
  '7 SMP',
  '8 SMP',
  '9 SMP',
  'X SMA',
  'XI SMA',
  'XII SMA',
  'Gapyear (lulus SMA)',
];

function getPasswordStrength(password) {
  if (!password) return { score: 0, label: '', color: 'bg-slate-200', text: '' };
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

  const [role, setRole] = useState('siswa');
  const [form, setForm] = useState({
    nama: '',
    nama_siswa: '',
    nama_panggilan: '',
    nama_ortu: '',
    username: '',
    no_hp: '',
    email: '',
    alamat: '',
    jenjang_kelas: '',
    teman_sekelas: '',
    password: '',
    confirmPassword: '',
  });
  const [selectedProgramIds, setSelectedProgramIds] = useState([]);
  const [kategoriFilter, setKategoriFilter] = useState('');
  const [mapelSearch, setMapelSearch] = useState('');

  const [optionsLoading, setOptionsLoading] = useState(true);
  const [kategoris, setKategoris] = useState([]);
  const [programs, setPrograms] = useState([]);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pendingSuccess, setPendingSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await requestGet(API_ENDPOINTS.PUBLIC.REGISTER_OPTIONS);
        if (!active) return;
        setKategoris(res?.data?.kategoris || []);
        setPrograms(res?.data?.programs || []);
      } catch {
        // Ignore silent fetch error; form still displays clean empty state
      } finally {
        if (active) setOptionsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);
  const passwordMismatch = Boolean(form.confirmPassword) && form.password !== form.confirmPassword;
  const isStudentEnrollment = role === 'siswa' || role === 'ortu';

  const kategoriLabelMap = useMemo(() => {
    const map = {};
    kategoris.forEach((k) => {
      map[k.kode] = k.nama;
    });
    return map;
  }, [kategoris]);

  const filteredPrograms = useMemo(() => {
    const q = mapelSearch.trim().toLowerCase();
    return programs.filter((p) => {
      if (kategoriFilter && p.kategori !== kategoriFilter) return false;
      if (q) {
        const hay = `${p.nama_program} ${p.jenjang || ''} ${p.kode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [programs, kategoriFilter, mapelSearch]);

  const selectedPrograms = useMemo(
    () => programs.filter((p) => selectedProgramIds.includes(p.id)),
    [programs, selectedProgramIds]
  );

  const totalSpp = useMemo(
    () => selectedPrograms.reduce((acc, p) => acc + Number(p.biaya_spp || 0), 0),
    [selectedPrograms]
  );

  const handleChange = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: field === 'username' ? value.replace(/\s+/g, '').toLowerCase() : value,
    }));
  };

  const toggleProgram = (id) => {
    setSelectedProgramIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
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
    if (role === 'ortu' && form.nama_siswa.trim().length < 2) {
      toast.error('Nama lengkap siswa wajib diisi');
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
    if (isStudentEnrollment && !form.jenjang_kelas) {
      toast.error('Silakan pilih kelas siswa terlebih dahulu');
      return;
    }
    if (isStudentEnrollment && selectedProgramIds.length === 0) {
      toast.error('Pilih minimal 1 mapel / program yang akan diikuti');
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
        nama_siswa: role === 'ortu' ? form.nama_siswa.trim() : nama,
        nama_panggilan: form.nama_panggilan.trim(),
        nama_ortu: role === 'siswa' ? form.nama_ortu.trim() : nama,
        username,
        no_hp: noHp,
        email,
        alamat: form.alamat.trim(),
        jenjang_kelas: form.jenjang_kelas,
        teman_sekelas: form.teman_sekelas.trim(),
        program_ids: selectedProgramIds,
        password: form.password,
      });

      if (result.requiresApproval) {
        setPendingSuccess(true);
        toast.success('Pendaftaran Tentor berhasil dikirim!');
      } else {
        toast.success(`Pendaftaran berhasil! Selamat datang di BHC COURSE, ${result.user?.nama || nama}!`);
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
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-xl border border-slate-200/80 p-6 sm:p-8">
        <div className="text-center mb-6">
          <img
            src="/logo.png"
            alt="BHC COURSE"
            className="w-20 h-20 rounded-2xl object-contain bg-white p-1 mx-auto border border-slate-100 shadow-xs"
          />
          <h1 className="text-xl font-extrabold text-slate-900 mt-3 tracking-tight">
            Pendaftaran &amp; Buat Akun BHC COURSE
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Brilliant House Course • Daftar siswa baru, pilih kelas, kategori program &amp; mapel
          </p>
        </div>

        {/* Pilihan Role */}
        <div className="mb-6">
          <label className="block text-xs font-semibold text-slate-700 mb-2">Daftar Sebagai</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setRole('siswa')}
              className={`text-left p-3 rounded-2xl border transition-all flex items-start gap-3 ${
                role === 'siswa'
                  ? 'border-[#EA580C] bg-amber-50/70 ring-2 ring-orange-500/20'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  role === 'siswa' ? 'bg-[#EA580C] text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                <BookOpen className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">Akun Siswa</p>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                  Siswa daftar mandiri &amp; pilih mapel
                </p>
              </div>
            </button>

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
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                  Daftarkan anak &amp; pantau belajar
                </p>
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
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                  Menunggu aktivasi Owner / Admin
                </p>
              </div>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Data Diri */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {role === 'ortu' ? 'Nama Orang Tua / Wali' : role === 'siswa' ? 'Nama Lengkap Siswa' : 'Nama Lengkap Tentor'}{' '}
                <span className="text-rose-500">*</span>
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

            {role === 'ortu' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Lengkap Siswa <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={form.nama_siswa}
                    onChange={(e) => handleChange('nama_siswa', e.target.value)}
                    placeholder="Nama lengkap anak"
                    className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
                    required
                  />
                </div>
              </div>
            )}

            {role === 'siswa' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nama Orang Tua / Wali</label>
                <div className="relative">
                  <Users className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={form.nama_ortu}
                    onChange={(e) => handleChange('nama_ortu', e.target.value)}
                    placeholder="Nama orang tua / wali (opsional)"
                    className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username Login <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={form.username}
                  onChange={(e) => handleChange('username', e.target.value)}
                  placeholder="contoh: salsa.sma"
                  className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                No. HP yang Tersambung WA <span className="text-rose-500">*</span>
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

            {isStudentEnrollment && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nama Panggilan Siswa</label>
                <input
                  type="text"
                  value={form.nama_panggilan}
                  onChange={(e) => handleChange('nama_panggilan', e.target.value)}
                  placeholder="Nama panggilan (opsional)"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
                />
              </div>
            )}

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

          {isStudentEnrollment && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Alamat Lengkap (Opsional)</label>
                <input
                  type="text"
                  value={form.alamat}
                  onChange={(e) => handleChange('alamat', e.target.value)}
                  placeholder="Alamat rumah / dusun / desa"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
                />
              </div>

              {/* Pilihan Kelas */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5">
                <label className="block text-xs font-bold text-slate-800">
                  Kelas Saat Ini <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {KELAS_OPTIONS.map((kls) => {
                    const active = form.jenjang_kelas === kls;
                    return (
                      <button
                        key={kls}
                        type="button"
                        onClick={() => handleChange('jenjang_kelas', kls)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-semibold border text-center transition-all ${
                          active
                            ? 'bg-[#EA580C] text-white border-[#EA580C] shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
                        }`}
                      >
                        {kls}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Kategori Program & Multi-Pilih Mapel + Biaya */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-800">
                      Kategori Program &amp; Mapel yang Akan Diikuti <span className="text-rose-500">*</span>
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Bisa memilih lebih dari satu mapel/program sesuai kebutuhan belajar
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-orange-800 text-[11px] font-bold self-start">
                    {selectedProgramIds.length} Dipilih
                  </span>
                </div>

                {/* Filter Kategori Program */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setKategoriFilter('')}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                      kategoriFilter === ''
                        ? 'bg-[#EA580C] text-white border-[#EA580C]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Semua Kategori
                  </button>
                  {kategoris.map((kat) => (
                    <button
                      key={kat.kode}
                      type="button"
                      onClick={() => setKategoriFilter(kat.kode)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        kategoriFilter === kat.kode
                          ? 'bg-[#EA580C] text-white border-[#EA580C]'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {kat.nama}
                    </button>
                  ))}
                </div>

                {/* Cari Mapel */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={mapelSearch}
                    onChange={(e) => setMapelSearch(e.target.value)}
                    placeholder="Cari nama mapel, jenjang, atau program..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                {/* Daftar Checkbox Mapel & Biaya */}
                {optionsLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 rounded-xl bg-slate-200/70 animate-pulse" />
                    ))}
                  </div>
                ) : filteredPrograms.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500 bg-white rounded-xl border border-slate-200">
                    Belum ada mapel/program aktif untuk filter ini.
                  </div>
                ) : (
                  <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                    {filteredPrograms.map((prog) => {
                      const checked = selectedProgramIds.includes(prog.id);
                      return (
                        <button
                          key={prog.id}
                          type="button"
                          onClick={() => toggleProgram(prog.id)}
                          className={`w-full text-left p-3 rounded-xl border flex items-start justify-between gap-3 transition-all ${
                            checked
                              ? 'bg-amber-50 border-[#EA580C] ring-1 ring-[#EA580C]'
                              : 'bg-white border-slate-200 hover:border-orange-300'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                checked ? 'bg-[#EA580C] border-[#EA580C] text-white' : 'border-slate-300 bg-white'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900">{prog.nama_program}</p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                                  {kategoriLabelMap[prog.kategori] || prog.kategori}
                                </span>
                                {prog.jenjang && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-orange-800">
                                    {prog.jenjang}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-xs font-extrabold text-[#EA580C] tabular-nums">
                              {formatRupiah(prog.biaya_spp)}
                            </p>
                            <p className="text-[10px] text-slate-400 tabular-nums">
                              Daftar: {formatRupiah(prog.biaya_daftar)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedPrograms.length > 0 && (
                  <div className="p-3 rounded-xl bg-white border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="text-xs text-slate-700">
                      <p className="font-bold flex items-center gap-1 text-slate-900">
                        <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />
                        Mapel Dipilih ({selectedPrograms.length}):
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {selectedPrograms.map((p) => p.nama_program).join(', ')}
                      </p>
                    </div>
                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-[10px] font-semibold uppercase text-slate-400">
                        {selectedPrograms.every((p) => String(p.kategori || '').toLowerCase() === 'privat')
                          ? 'Biaya per Pertemuan'
                          : 'Estimasi SPP'}
                      </p>
                      <p className="text-sm font-extrabold text-[#EA580C] tabular-nums">
                        {formatRupiah(totalSpp)}
                        {selectedPrograms.every((p) => String(p.kategori || '').toLowerCase() === 'privat')
                          ? '/pertemuan'
                          : '/bln'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Preferensi Teman Sekelas */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Ingin Sekelas dengan Siapa? (Opsional)
                </label>
                <input
                  type="text"
                  value={form.teman_sekelas}
                  onChange={(e) => handleChange('teman_sekelas', e.target.value)}
                  placeholder="Tuliskan nama teman jika sudah ada yang les di BHC"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#EA580C]"
                />
              </div>
            </>
          )}

          {/* Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-bold shadow-sm disabled:opacity-60 transition-all"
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
