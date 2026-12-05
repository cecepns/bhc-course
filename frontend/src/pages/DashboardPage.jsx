import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Users,
  Wallet,
  TrendingUp,
  School,
  UserCheck,
  BookOpen,
  Target,
  AlertTriangle,
  Search,
  Edit3,
} from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Modal } from '@/components/Modal';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { BULAN_OPTIONS } from '@/utils/options';
import { useAuth } from '@/hooks/useAuth';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet, requestPost } from '@/utils/request';
import { NAMA_BULAN, formatRupiah } from '@/utils/format';

export function DashboardPage() {
  const { user } = useAuth();
  const now = new Date();
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [targetForm, setTargetForm] = useState({ target_pendapatan: 10000000, target_siswa_aktif: 35 });
  const [savingTarget, setSavingTarget] = useState(false);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.DASHBOARD, { bulan, tahun });
      setData(res.data);
      if (res.data?.target) {
        setTargetForm({
          target_pendapatan: Number(res.data.target.target_pendapatan || 10000000),
          target_siswa_aktif: Number(res.data.target.target_siswa_aktif || 35),
        });
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Gagal memuat dashboard'));
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleSaveTarget = async (e) => {
    e.preventDefault();
    setSavingTarget(true);
    try {
      await requestPost(API_ENDPOINTS.TARGET, {
        bulan,
        tahun,
        target_pendapatan: Number(targetForm.target_pendapatan),
        target_siswa_aktif: Number(targetForm.target_siswa_aktif),
      });
      toast.success('Target bulanan diperbarui');
      setTargetModalOpen(false);
      fetchDashboard();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingTarget(false);
    }
  };

  const kpi = data?.kpi || {};
  const targetPendapatan = Number(data?.target?.target_pendapatan || 10000000);
  const pctPendapatan = targetPendapatan > 0 ? Math.min(100, Math.round((Number(kpi.pendapatan_bulan || 0) / targetPendapatan) * 100)) : 0;

  return (
    <Layout title="Dashboard">
      {/* Filter Analisa */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-5 flex flex-wrap items-center gap-3 shadow-xs">
        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Filter Analisa:</span>
        <div className="w-40">
          <AppSelect options={BULAN_OPTIONS} value={bulan} onChange={(val) => setBulan(Number(val))} />
        </div>
        <input
          type="number"
          value={tahun}
          onChange={(e) => setTahun(Number(e.target.value))}
          className="w-24 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
        />
        <button
          type="button"
          onClick={fetchDashboard}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors"
        >
          <Search className="w-4 h-4" />
          Tampilkan
        </button>
      </div>

      {/* KPI Cards */}
      {loading ? (
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${user?.role === 'owner' ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-4 mb-6`}>
          {(user?.role === 'owner' ? [1, 2, 3, 4, 5] : [1, 2, 3, 4]).map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${user?.role === 'owner' ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-4 mb-6`}>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Siswa Aktif / Terdaftar</span>
              <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-3 tabular-nums">
              {kpi.siswa_aktif || 0} <span className="text-sm font-semibold text-slate-400">/ {kpi.total_siswa || 0}</span>
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Pendapatan Hari Ini</span>
              <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-3 tabular-nums">
              {formatRupiah(kpi.pendapatan_hari_ini || 0)}
            </p>
          </div>

          {user?.role === 'owner' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Pendapatan Bulanan ({NAMA_BULAN[bulan - 1]})
                </span>
                <span className="w-9 h-9 rounded-xl bg-orange-50 text-[#EA580C] flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </span>
              </div>
              <p className="text-2xl font-extrabold text-[#EA580C] mt-3 tabular-nums">
                {formatRupiah(kpi.pendapatan_bulan || 0)}
              </p>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Total Kelas Aktif</span>
              <span className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <School className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-3 tabular-nums">{kpi.total_kelas || 0}</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Tentor Hadir Hari Ini</span>
              <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-3 tabular-nums">
              {kpi.guru_hadir_hari_ini || 0} <span className="text-sm font-semibold text-slate-400">/ {kpi.total_guru || 0}</span>
            </p>
          </div>
        </div>
      )}

      {/* Statistik Murid per Program */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#EA580C]" />
            Statistik Murid Aktif per Program ({NAMA_BULAN[bulan - 1]})
          </h3>
          <Link to="/akademik/jadwal" className="text-xs font-semibold text-[#EA580C] hover:underline">
            Cek Kelas Kosong
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(data?.program_stats || []).map((prog) => (
            <div key={prog.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
              <p className="text-xs font-bold text-slate-500 uppercase truncate">{prog.nama_program}</p>
              <p className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">{prog.total_anak} Anak</p>
              <div className="flex items-center gap-3 mt-2 text-xs font-semibold">
                <span className="text-emerald-600">Lunas: {prog.lunas}</span>
                <span className="text-slate-300">|</span>
                <span className="text-amber-600">Belum: {prog.belum}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Row: Target (Owner) / Stok Modul + Owner Laba Rugi / Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {user?.role === 'owner' ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Target className="w-4 h-4 text-amber-600" />
                Pencapaian Target ({NAMA_BULAN[bulan - 1]})
              </h3>
              <button
                type="button"
                onClick={() => setTargetModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-semibold transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Set Target
              </button>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 font-medium">Omset Pendapatan Bulanan</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatRupiah(kpi.pendapatan_bulan || 0)} / {formatRupiah(targetPendapatan)}
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-[#EA580C] rounded-full transition-all duration-500"
                  style={{ width: `${pctPendapatan}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 text-right tabular-nums">{pctPendapatan}% tercapai</p>
            </div>

            {(data?.stok_menipis || []).length > 0 && (
              <div className="mt-5 pt-4 border-t border-slate-100">
                <p className="text-xs font-bold text-rose-600 flex items-center gap-1.5 mb-2">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Peringatan Stok Modul Menipis
                </p>
                <div className="space-y-1.5">
                  {data.stok_menipis.map((m) => (
                    <div key={m.id} className="flex items-center justify-between text-xs bg-rose-50/60 px-3 py-1.5 rounded-lg">
                      <span className="font-medium text-slate-700">{m.nama_modul}</span>
                      <span className="font-bold text-rose-700 tabular-nums">Sisa {m.stok}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Ringkasan Operasional &amp; Stok Modul
            </h3>
            <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-100 flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-emerald-800">Pendapatan Masuk Hari Ini</span>
              <span className="text-base font-extrabold text-emerald-700 tabular-nums">
                {formatRupiah(kpi.pendapatan_hari_ini || 0)}
              </span>
            </div>
            {(data?.stok_menipis || []).length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-rose-600 mb-1">Peringatan Stok Modul Menipis</p>
                {data.stok_menipis.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-xs bg-rose-50/60 px-3 py-1.5 rounded-lg">
                    <span className="font-medium text-slate-700">{m.nama_modul}</span>
                    <span className="font-bold text-rose-700 tabular-nums">Sisa {m.stok}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Semua stok modul belajar dalam kondisi aman.</p>
            )}
          </div>
        )}

        {/* Laba Rugi Summary - Strictly Owner Only */}
        {user?.role === 'owner' ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                Laba Rugi (Khusus Owner)
              </h3>
              <Link to="/keuangan/laba-rugi" className="text-xs font-semibold text-[#EA580C] hover:underline">
                Detail Lengkap
              </Link>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Pendapatan (SPP, Daftar & Modul)</span>
                <span className="font-bold text-emerald-600 tabular-nums">
                  {formatRupiah(data?.laba_rugi_summary?.total_pendapatan || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Honor Tentor Dibayarkan</span>
                <span className="font-bold text-rose-600 tabular-nums">
                  - {formatRupiah(data?.laba_rugi_summary?.gaji_guru || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Pengeluaran Unit Operasional</span>
                <span className="font-bold text-rose-600 tabular-nums">
                  - {formatRupiah(data?.laba_rugi_summary?.pengeluaran_unit || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="font-bold text-slate-900">Laba Bersih</span>
                <span className="text-lg font-extrabold text-[#EA580C] tabular-nums">
                  {formatRupiah(data?.laba_rugi_summary?.laba_bersih || 0)}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">Akses Cepat Operasional</h3>
              <div className="grid grid-cols-2 gap-2.5 mt-3">
                <Link
                  to="/keuangan/jatuh-tempo"
                  className="p-3 rounded-xl border border-slate-200 hover:border-[#EA580C]/40 text-xs font-semibold text-slate-700"
                >
                  Tagihan SPP Jatuh Tempo
                </Link>
                <Link
                  to="/akademik/jadwal"
                  className="p-3 rounded-xl border border-slate-200 hover:border-[#EA580C]/40 text-xs font-semibold text-slate-700"
                >
                  Cek Slot Kelas Kosong
                </Link>
                <Link
                  to="/keuangan/gaji"
                  className="p-3 rounded-xl border border-slate-200 hover:border-[#EA580C]/40 text-xs font-semibold text-slate-700"
                >
                  Input Honor Tentor
                </Link>
                <Link
                  to="/keuangan/modul"
                  className="p-3 rounded-xl border border-slate-200 hover:border-[#EA580C]/40 text-xs font-semibold text-slate-700"
                >
                  Stok Modul & Bahan Ajar
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Set Target */}
      <Modal
        open={targetModalOpen}
        onClose={() => setTargetModalOpen(false)}
        title={`Set Target ${NAMA_BULAN[bulan - 1]} ${tahun}`}
        size="sm"
      >
        <form onSubmit={handleSaveTarget} className="space-y-4">
          <FormField label="Target Pendapatan (Rp)" required>
            <input
              type="number"
              className={inputClass}
              value={targetForm.target_pendapatan}
              onChange={(e) => setTargetForm((f) => ({ ...f, target_pendapatan: e.target.value }))}
              required
            />
          </FormField>
          <FormField label="Target Siswa Aktif" required>
            <input
              type="number"
              className={inputClass}
              value={targetForm.target_siswa_aktif}
              onChange={(e) => setTargetForm((f) => ({ ...f, target_siswa_aktif: e.target.value }))}
              required
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTargetModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingTarget}
              className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold disabled:opacity-60"
            >
              {savingTarget ? 'Menyimpan...' : 'Simpan Target'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
