import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BookOpen, CalendarCheck, Wallet, FileBarChart2, CheckCircle2, AlertCircle } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet } from '@/utils/request';
import { NAMA_BULAN, formatJam, formatRupiah, formatTanggal } from '@/utils/format';

export function OrtuDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    requestGet(API_ENDPOINTS.ORTU.DASHBOARD)
      .then((res) => setData(res.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout title="Portal Orang Tua">
      <PageHeader title="Ringkasan Belajar Anak" />

      {loading ? (
        <div className="h-48 rounded-2xl bg-slate-200/70 animate-pulse" />
      ) : (
        <div className="space-y-6">
          {/* Kartu Anak */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(data?.anak || []).map((anak) => (
              <div key={anak.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">{anak.nama_siswa}</h3>
                    <p className="text-xs text-slate-500">
                      {anak.nama_program} • {anak.nama_kelas || 'Belum ada kelas'}
                    </p>
                  </div>
                  {anak.spp_bulan_ini ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      SPP Bulan Ini Lunas
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold border border-amber-200">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Jatuh Tempo Tgl {anak.tanggal_jatuh_tempo}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 rounded-xl p-3.5">
                  <div>
                    <p className="text-slate-400 font-semibold">Guru Wali</p>
                    <p className="font-bold text-slate-800 mt-0.5">{anak.nama_guru_wali || '-'}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold">Jadwal Belajar</p>
                    <p className="font-bold text-slate-800 mt-0.5">
                      {anak.hari ? `${anak.hari} (${formatJam(anak.jam_mulai)})` : '-'}
                    </p>
                  </div>
                </div>

                {anak.paket_aktif && (
                  <div className="p-3.5 rounded-xl border border-pink-100 bg-pink-50/40 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#7C1248]">{anak.paket_aktif.nama_paket}</span>
                      <StatusBadge status={anak.paket_aktif.status} />
                    </div>
                    <div className="w-full h-2 rounded-full bg-white overflow-hidden border border-pink-100">
                      <div
                        className={`h-full rounded-full ${anak.paket_aktif.status === 'lunas' ? 'bg-emerald-500' : 'bg-[#7C1248]'}`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round((Number(anak.paket_aktif.total_terbayar) / Math.max(1, Number(anak.paket_aktif.total_tagihan))) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                      <span>Terbayar: <strong>{formatRupiah(anak.paket_aktif.total_terbayar)}</strong></span>
                      <span>
                        {Number(anak.paket_aktif.sisa_tagihan) > 0
                          ? <>Sisa Cicilan: <strong className="text-rose-600">{formatRupiah(anak.paket_aktif.sisa_tagihan)}</strong></>
                          : <strong className="text-emerald-700">Lunas</strong>}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Kehadiran & Materi Terbaru */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#7C1248]" />
                Materi yang Dipelajari & Kehadiran Terbaru
              </h3>
              <Link to="/ortu/kehadiran" className="text-xs font-semibold text-[#7C1248] hover:underline">
                Lihat Semua
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {(data?.kehadiran_terbaru || []).length === 0 ? (
                <p className="text-sm text-slate-400 py-4">Belum ada catatan sesi belajar.</p>
              ) : (
                data.kehadiran_terbaru.slice(0, 5).map((item) => (
                  <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-500">{formatTanggal(item.tanggal)}</span>
                        <span className="text-xs font-semibold text-[#7C1248]">• {item.nama_siswa}</span>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-1">
                        {item.materi_individu || item.materi_hari_ini}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Guru: <strong>{item.nama_guru}</strong> {item.catatan_guru ? `• "${item.catatan_guru}"` : ''}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Riwayat SPP & Monthly Report Ringkas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-600" />
                  Riwayat Bayar SPP Terakhir
                </h3>
                <Link to="/ortu/pembayaran" className="text-xs font-semibold text-[#7C1248] hover:underline">
                  Lihat Kuitansi
                </Link>
              </div>
              <div className="divide-y divide-slate-100 text-sm">
                {(data?.pembayaran_terbaru || []).slice(0, 4).map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-800">{p.nama_siswa}</p>
                      <p className="text-xs text-slate-500">
                        {p.bulan ? NAMA_BULAN[p.bulan - 1] : ''} {p.tahun} • {formatTanggal(p.tanggal_bayar)}
                      </p>
                    </div>
                    <span className="font-bold text-emerald-700 tabular-nums">{formatRupiah(p.nominal)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileBarChart2 className="w-4 h-4 text-indigo-600" />
                  Monthly Report Perkembangan
                </h3>
                <Link to="/ortu/perkembangan" className="text-xs font-semibold text-[#7C1248] hover:underline">
                  Buka Rapor
                </Link>
              </div>
              <div className="space-y-3">
                {(data?.laporan_terbaru || []).slice(0, 2).map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between text-xs font-bold text-[#7C1248]">
                      <span>{r.nama_siswa}</span>
                      <span>{NAMA_BULAN[r.bulan - 1]} {r.tahun}</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 mt-1">{r.capaian_level}</p>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{r.catatan_perkembangan}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
