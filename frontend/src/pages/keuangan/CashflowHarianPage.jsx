import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowDownLeft, ArrowUpRight, Wallet, Printer } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { AppSelect } from '@/components/AppSelect';
import { BULAN_OPTIONS } from '@/utils/options';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet } from '@/utils/request';
import { NAMA_BULAN, formatRupiah, formatTanggal } from '@/utils/format';
import { printCashflowHarianReport } from '@/utils/printReport';

export function CashflowHarianPage() {
  const { user } = useAuth();
  const now = new Date();
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [tab, setTab] = useState('rekap'); // 'rekap' | 'mutasi'
  const [jenisFilter, setJenisFilter] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);

  const [mutasi, setMutasi] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState(null);
  const [rekapHarian, setRekapHarian] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);

  const fetchCashflow = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      try {
        const [res, sRes] = await Promise.all([
          requestGet(API_ENDPOINTS.LAPORAN.CASHFLOW_HARIAN, {
            bulan,
            tahun,
            jenis: jenisFilter,
            search: debouncedSearch,
            page,
            limit,
          }),
          requestGet(API_ENDPOINTS.PENGATURAN),
        ]);
        setMutasi(res.data || []);
        setPagination(res.pagination);
        setSummary(res.summary);
        setRekapHarian(res.rekap_harian || []);
        setSettings(sRes.data || {});
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [bulan, tahun, jenisFilter, debouncedSearch, pagination.limit]
  );

  useEffect(() => {
    fetchCashflow(1, pagination.limit);
  }, [bulan, tahun, jenisFilter, debouncedSearch]);

  const mutasiColumns = [
    { key: 'tanggal', label: 'Tanggal', render: (r) => <span className="font-semibold">{formatTanggal(r.tanggal)}</span> },
    {
      key: 'jenis',
      label: 'Arus & Kategori',
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge status={r.jenis} label={r.jenis === 'masuk' ? 'Kas Masuk' : 'Kas Keluar'} />
          <p className="text-[11px] font-bold text-slate-500">{r.kategori}</p>
        </div>
      ),
    },
    { key: 'keterangan', label: 'Keterangan' },
    {
      key: 'masuk',
      label: 'Masuk (+)',
      render: (r) =>
        r.jenis === 'masuk' ? (
          <span className="font-bold text-emerald-600 tabular-nums">+{formatRupiah(r.nominal)}</span>
        ) : (
          <span className="text-slate-300">-</span>
        ),
    },
    {
      key: 'keluar',
      label: 'Keluar (-)',
      render: (r) =>
        r.jenis === 'keluar' ? (
          <span className="font-bold text-rose-600 tabular-nums">-{formatRupiah(r.nominal)}</span>
        ) : (
          <span className="text-slate-300">-</span>
        ),
    },
    {
      key: 'saldo_berjalan',
      label: 'Saldo Berjalan',
      render: (r) => (
        <span className={`font-extrabold tabular-nums ${r.saldo_berjalan >= 0 ? 'text-slate-900' : 'text-rose-600'}`}>
          {formatRupiah(r.saldo_berjalan)}
        </span>
      ),
    },
  ];

  return (
    <Layout title="Cashflow Harian">
      <PageHeader
        title="Cashflow Harian & Total Akhir Bulan"
        subtitle="Arus kas masuk dan keluar per tanggal beserta saldo berjalan"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <AppSelect options={BULAN_OPTIONS} value={bulan} onChange={(val) => setBulan(Number(val))} />
            </div>
            <input
              type="number"
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value))}
              className="w-24 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white"
            />
            <button
              type="button"
              disabled={!summary}
              onClick={() => printCashflowHarianReport({ summary, rekap_harian: rekapHarian }, settings, user?.nama)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-50 text-white text-sm font-semibold"
            >
              <Printer className="w-4 h-4" />
              Cetak / Simpan PDF
            </button>
          </div>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Kas Masuk ({NAMA_BULAN[bulan - 1]})</span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-emerald-600 mt-2 tabular-nums">
            {formatRupiah(summary?.total_masuk || 0)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Kas Keluar ({NAMA_BULAN[bulan - 1]})</span>
            <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-rose-600 mt-2 tabular-nums">
            {formatRupiah(summary?.total_keluar || 0)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Saldo Akhir Bulan</span>
            <span className="w-9 h-9 rounded-xl bg-amber-50 text-[#EA580C] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <p className={`text-2xl font-extrabold mt-2 tabular-nums ${(summary?.saldo_akhir || 0) >= 0 ? 'text-[#EA580C]' : 'text-rose-600'}`}>
            {formatRupiah(summary?.saldo_akhir || 0)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200 mb-5">
        <button
          type="button"
          onClick={() => setTab('rekap')}
          className={`px-4 py-1.5 rounded-lg text-sm font-semibold ${tab === 'rekap' ? 'bg-[#EA580C] text-white' : 'text-slate-600'}`}
        >
          Rekap Harian ({rekapHarian.length} Hari)
        </button>
        <button
          type="button"
          onClick={() => setTab('mutasi')}
          className={`px-4 py-1.5 rounded-lg text-sm font-semibold ${tab === 'mutasi' ? 'bg-[#EA580C] text-white' : 'text-slate-600'}`}
        >
          Mutasi Detail Transaksi
        </button>
      </div>

      {tab === 'rekap' ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3 text-right">Transaksi</th>
                  <th className="px-4 py-3 text-right">Kas Masuk (+)</th>
                  <th className="px-4 py-3 text-right">Kas Keluar (-)</th>
                  <th className="px-4 py-3 text-right">Arus Bersih Hari Ini</th>
                  <th className="px-4 py-3 text-right">Saldo Akumulasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">Memuat cashflow harian...</td>
                  </tr>
                ) : rekapHarian.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">Belum ada transaksi kas pada bulan ini.</td>
                  </tr>
                ) : (
                  rekapHarian.map((d) => (
                    <tr key={d.tanggal} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{formatTanggal(d.tanggal)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600">{d.jumlah_transaksi}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-600">
                        {formatRupiah(d.kas_masuk)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-rose-600">
                        {formatRupiah(d.kas_keluar)}
                      </td>
                      <td className={`px-4 py-3 text-right tabular-nums font-bold ${d.arus_bersih >= 0 ? 'text-slate-800' : 'text-rose-600'}`}>
                        {formatRupiah(d.arus_bersih)}
                      </td>
                      <td className={`px-4 py-3 text-right tabular-nums font-extrabold ${d.saldo_akumulasi >= 0 ? 'text-[#EA580C]' : 'text-rose-600'}`}>
                        {formatRupiah(d.saldo_akumulasi)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {rekapHarian.length > 0 && (
                <tfoot>
                  <tr className="bg-amber-50/70 border-t-2 border-amber-200 text-sm font-extrabold">
                    <td className="px-4 py-3.5 text-slate-900">TOTAL AKHIR BULAN ({NAMA_BULAN[bulan - 1].toUpperCase()})</td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-slate-800">{summary?.total_transaksi || 0}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-emerald-700">{formatRupiah(summary?.total_masuk || 0)}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-rose-700">{formatRupiah(summary?.total_keluar || 0)}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-slate-900">{formatRupiah(summary?.saldo_akhir || 0)}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-[#EA580C]">{formatRupiah(summary?.saldo_akhir || 0)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      ) : (
        <DataTable
          columns={mutasiColumns}
          data={mutasi}
          loading={loading}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Cari keterangan atau kategori..."
          filters={
            <div className="w-40">
              <AppSelect
                value={jenisFilter}
                onChange={(val) => setJenisFilter(val)}
                options={[
                  { value: '', label: 'Semua Arus' },
                  { value: 'masuk', label: 'Kas Masuk' },
                  { value: 'keluar', label: 'Kas Keluar' },
                ]}
              />
            </div>
          }
          pagination={pagination}
          onPageChange={(p) => fetchCashflow(p, pagination.limit)}
          onLimitChange={(l) => fetchCashflow(1, l)}
        />
      )}
    </Layout>
  );
}
