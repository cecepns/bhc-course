import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { TrendingUp, Printer, ShieldCheck } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet } from '@/utils/request';
import { NAMA_BULAN, formatRupiah } from '@/utils/format';
import { useAuth } from '@/hooks/useAuth';
import { printLabaRugiReport } from '@/utils/printReport';
import { AppSelect } from '@/components/AppSelect';
import { BULAN_OPTIONS } from '@/utils/options';

export function LabaRugiPage() {
  const { user } = useAuth();
  const now = new Date();
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, sRes] = await Promise.all([
        requestGet(API_ENDPOINTS.LAPORAN.LABA_RUGI, { bulan, tahun }),
        requestGet(API_ENDPOINTS.PENGATURAN),
      ]);
      setData(res.data);
      setSettings(sRes.data || {});
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const maxTrend = Math.max(
    1,
    ...(data?.trend || []).flatMap((t) => [Number(t.pendapatan), Number(t.pengeluaran)])
  );

  return (
    <Layout title="Laporan Laba Rugi (Owner)">
      <PageHeader
        title="Laporan Laba Rugi (Profit & Loss)"
        subtitle="Akses khusus Owner Rumah Belajar Anak Hebat"
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <div className="w-36">
              <AppSelect options={BULAN_OPTIONS} value={bulan} onChange={(val) => setBulan(Number(val))} />
            </div>
            <input type="number" value={tahun} onChange={(e) => setTahun(Number(e.target.value))} className="w-24 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white" />
            <button
              type="button"
              disabled={!data}
              onClick={() => printLabaRugiReport(data, settings, user?.nama)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7C1248] hover:bg-[#640D39] disabled:opacity-50 text-white text-sm font-semibold"
            >
              <Printer className="w-4 h-4" />
              Cetak / Simpan PDF
            </button>
          </div>
        }
      />

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200/70 animate-pulse" />
      ) : (
        data && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                <p className="text-xs font-semibold text-slate-500">Total Pendapatan</p>
                <p className="text-xl font-extrabold text-emerald-600 mt-2 tabular-nums">{formatRupiah(data.pendapatan.total)}</p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                <p className="text-xs font-semibold text-slate-500">Total Beban & Gaji</p>
                <p className="text-xl font-extrabold text-rose-600 mt-2 tabular-nums">{formatRupiah(data.beban.total)}</p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                <p className="text-xs font-semibold text-slate-500">Laba Bersih</p>
                <p className={`text-xl font-extrabold mt-2 tabular-nums ${data.laba_bersih >= 0 ? 'text-[#7C1248]' : 'text-rose-600'}`}>
                  {formatRupiah(data.laba_bersih)}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                <p className="text-xs font-semibold text-slate-500">Margin Laba</p>
                <p className="text-xl font-extrabold text-slate-900 mt-2 tabular-nums flex items-center gap-1.5">
                  <ShieldCheck className="w-5 h-5 text-[#7C1248]" />
                  {data.margin_persen}%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Rincian Laba Rugi */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">A. Pendapatan</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-600">Pendapatan SPP Bulanan</span>
                      <span className="font-semibold tabular-nums">{formatRupiah(data.pendapatan.spp)}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-600">Biaya Pendaftaran & Lainnya</span>
                      <span className="font-semibold tabular-nums">{formatRupiah(data.pendapatan.pendaftaran_lainnya)}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-600">Penjualan Modul / Bahan Ajar</span>
                      <span className="font-semibold tabular-nums">{formatRupiah(data.pendapatan.penjualan_modul)}</span>
                    </div>
                    <div className="flex justify-between pt-2 font-bold text-emerald-700">
                      <span>Total Pendapatan</span>
                      <span className="tabular-nums">{formatRupiah(data.pendapatan.total)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">B. Beban Operasional & Gaji</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-600">Gaji Guru (Register Gaji Dibayar)</span>
                      <span className="font-semibold tabular-nums">{formatRupiah(data.beban.gaji_guru)}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-600">Pembelian Stok Modul</span>
                      <span className="font-semibold tabular-nums">{formatRupiah(data.beban.pembelian_modul)}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-600">Pengeluaran Unit Operasional</span>
                      <span className="font-semibold tabular-nums">{formatRupiah(data.beban.operasional_unit)}</span>
                    </div>
                    <div className="flex justify-between pt-2 font-bold text-rose-700">
                      <span>Total Beban</span>
                      <span className="tabular-nums">{formatRupiah(data.beban.total)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tren 6 Bulan Terakhir */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-5">
                  <TrendingUp className="w-4 h-4 text-[#7C1248]" />
                  Tren Pendapatan vs Pengeluaran (6 Bulan)
                </h3>
                <div className="space-y-4">
                  {(data.trend || []).map((t) => (
                    <div key={`${t.tahun}-${t.bulan}`} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-700">{NAMA_BULAN[t.bulan - 1]} {t.tahun}</span>
                        <span className={`tabular-nums ${t.laba_bersih >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                          Laba: {formatRupiah(t.laba_bersih)}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((t.pendapatan / maxTrend) * 100)}%` }} />
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-rose-400 rounded-full" style={{ width: `${Math.round((t.pengeluaran / maxTrend) * 100)}%` }} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-4 mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Pendapatan</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-400" /> Beban & Gaji</span>
                </div>
              </div>
            </div>
          </div>
        )
      )}
    </Layout>
  );
}
