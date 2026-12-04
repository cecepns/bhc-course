import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Receipt, Printer } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { KuitansiModal } from '@/components/KuitansiModal';
import { AppSelect } from '@/components/AppSelect';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet } from '@/utils/request';
import { NAMA_BULAN, formatJam, formatRupiah, formatTanggal } from '@/utils/format';
import { printMonthlyReport } from '@/utils/printReport';
import { renderDurasiDetail } from '@/pages/akademik/AbsensiSiswaPage';

const DURASI_FILTER_OPTIONS = [
  { value: '', label: 'Semua Ket. Durasi' },
  { value: 'ontime', label: 'On Time' },
  { value: 'kekurangan', label: 'Kekurangan Waktu' },
  { value: 'kelebihan', label: 'Kelebihan Waktu' },
];

export function OrtuKehadiranPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [statusDurasi, setStatusDurasi] = useState('');

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      try {
        const res = await requestGet(API_ENDPOINTS.ORTU.KEHADIRAN, {
          page,
          limit,
          search: debouncedSearch,
          status_durasi: statusDurasi,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, statusDurasi, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, statusDurasi]);

  const columns = [
    { key: 'tanggal', label: 'Tanggal', render: (r) => <span className="font-semibold whitespace-nowrap">{formatTanggal(r.tanggal)}</span> },
    {
      key: 'nama_siswa',
      label: 'Siswa',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_siswa}</p>
          <p className="text-xs text-slate-500">{r.nama_kelas}</p>
        </div>
      ),
    },
    {
      key: 'jam_datang',
      label: 'Jam Datang',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 tabular-nums">{r.jam_datang ? formatJam(r.jam_datang) : '-'}</p>
          <p className="text-xs text-slate-500">{r.jadwal_mulai ? `Jadwal ${formatJam(r.jadwal_mulai)}` : ''}</p>
        </div>
      ),
    },
    {
      key: 'jam_pulang',
      label: 'Jam Pulang',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 tabular-nums">{r.jam_pulang ? formatJam(r.jam_pulang) : '-'}</p>
          <p className="text-xs text-slate-500">
            {r.durasi_aktual_menit != null ? `${r.durasi_aktual_menit} menit` : r.status === 'hadir' ? 'Belum pulang' : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'status_durasi',
      label: 'Ket. Durasi',
      render: (r) => renderDurasiDetail(r),
    },
    {
      key: 'materi',
      label: 'Materi & Guru',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.materi_individu || r.materi_hari_ini}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Guru: {r.nama_guru} {r.catatan_guru ? `• "${r.catatan_guru}"` : ''}
          </p>
        </div>
      ),
    },
    { key: 'status', label: 'Kehadiran', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <Layout title="Kehadiran & Jam Belajar">
      <PageHeader
        title="Riwayat Kehadiran, Jam Datang / Pulang & Materi"
        subtitle="Pantau jam kedatangan, jam pulang, durasi les (On Time / Kurang / Lebih), serta materi anak"
      />
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari materi, siswa, atau nama guru..."
        filters={
          <div className="w-44">
            <AppSelect options={DURASI_FILTER_OPTIONS} value={statusDurasi} onChange={(val) => setStatusDurasi(val)} />
          </div>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />
    </Layout>
  );
}

export function OrtuPembayaranPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [kuitansiRow, setKuitansiRow] = useState(null);

  const fetchList = useCallback(async (page = 1, limit = pagination.limit) => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.ORTU.PEMBAYARAN, { page, limit });
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [pagination.limit]);

  useEffect(() => {
    fetchList(1, 10);
  }, []);

  const columns = [
    { key: 'no_kuitansi', label: 'No. Kuitansi', render: (r) => <span className="font-mono font-bold text-xs">{r.no_kuitansi}</span> },
    { key: 'nama_siswa', label: 'Siswa', render: (r) => <span className="font-semibold">{r.nama_siswa}</span> },
    { key: 'periode', label: 'Periode', render: (r) => `${r.bulan ? NAMA_BULAN[r.bulan - 1] : ''} ${r.tahun || ''}` },
    { key: 'nominal', label: 'Nominal', render: (r) => <span className="font-bold tabular-nums">{formatRupiah(r.nominal)}</span> },
    { key: 'tanggal_bayar', label: 'Tanggal Bayar', render: (r) => formatTanggal(r.tanggal_bayar) },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'aksi',
      label: 'Kuitansi',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (r) => (
        <button
          type="button"
          onClick={() => setKuitansiRow(r)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-[#EA580C] text-xs font-semibold"
        >
          <Receipt className="w-3.5 h-3.5" />
          Lihat
        </button>
      ),
    },
  ];

  return (
    <Layout title="Riwayat Pembayaran SPP">
      <PageHeader title="Riwayat Pembayaran SPP & Kuitansi Digital" />
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />
      <KuitansiModal open={Boolean(kuitansiRow)} onClose={() => setKuitansiRow(null)} pembayaran={kuitansiRow} />
    </Layout>
  );
}

const ASPEK = [
  { key: 'nilai_membaca', label: 'Kelancaran Membaca / Berhitung' },
  { key: 'nilai_pemahaman', label: 'Pemahaman Materi' },
  { key: 'nilai_konsentrasi', label: 'Konsentrasi Belajar' },
  { key: 'nilai_kemandirian', label: 'Kemandirian' },
  { key: 'nilai_sikap', label: 'Sikap & Antusiasme' },
];

export function OrtuPerkembanganPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    requestGet(API_ENDPOINTS.ORTU.PERKEMBANGAN, { limit: 20 })
      .then((res) => setRows(res.data || []))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout title="Laporan Perkembangan Anak">
      <PageHeader
        title="Monthly Report Perkembangan Belajar Anak"
        actions={
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => printMonthlyReport(rows)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-50 text-white text-sm font-semibold no-print"
          >
            <Printer className="w-4 h-4" />
            Cetak / Simpan PDF
          </button>
        }
      />

      {loading ? (
        <div className="h-48 rounded-2xl bg-slate-200/70 animate-pulse" />
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Belum ada laporan perkembangan bulanan untuk Ananda.
        </div>
      ) : (
        <div className="space-y-5">
          {rows.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-50 text-[#EA580C] text-xs font-bold">
                    {NAMA_BULAN[r.bulan - 1]} {r.tahun}
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1.5">{r.nama_siswa}</h3>
                  <p className="text-xs text-slate-500">{r.nama_program} • Guru: {r.nama_guru}</p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-semibold text-slate-400 uppercase">Capaian Level</p>
                  <p className="text-sm font-bold text-[#EA580C] mt-0.5">{r.capaian_level}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(Array.isArray(r.detail_nilai) && r.detail_nilai.length > 0
                  ? r.detail_nilai
                  : ASPEK.map((a) => ({ kriteria: a.label, nilai: Number(r[a.key] || 0) }))
                ).map((item, idx) => {
                  const val = Number(item.nilai || 0);
                  return (
                    <div key={`${item.kriteria}-${idx}`}>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="text-slate-700">{item.kriteria}</span>
                        <span className="text-[#EA580C] tabular-nums">{val} / 5</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-[#EA580C] rounded-full" style={{ width: `${(val / 5) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs font-bold text-slate-500 uppercase mb-1">Catatan Perkembangan dari Guru</p>
                  <p className="text-sm text-slate-800">{r.catatan_perkembangan}</p>
                </div>
                <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <p className="text-xs font-bold text-emerald-700 uppercase mb-1">Saran Pendampingan di Rumah</p>
                  <p className="text-sm text-slate-800">{r.rekomendasi_ortu || '-'}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}
