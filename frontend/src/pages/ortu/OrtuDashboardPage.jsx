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
import { renderDurasiDetail } from '@/pages/akademik/AbsensiSiswaPage';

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
    <Layout title="Portal Belajar">
      <PageHeader title="Ringkasan Belajar & Jadwal" />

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
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {anak.nama_siswa}
                      {anak.jenjang_kelas ? (
                        <span className="ml-2 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-orange-800 align-middle">
                          {anak.jenjang_kelas}
                        </span>
                      ) : null}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {anak.nama_program} • {anak.nama_kelas || 'Belum ada kelas'}
                    </p>
                    {anak.program_pilihan_json && (() => {
                      try {
                        const list = JSON.parse(anak.program_pilihan_json);
                        if (Array.isArray(list) && list.length > 1) {
                          return (
                            <p className="text-[11px] text-[#EA580C] font-semibold mt-1">
                              Mapel diikuti ({list.length}): {list.map((p) => p.nama_program).join(', ')}
                            </p>
                          );
                        }
                      } catch {
                        // Ignore invalid JSON
                      }
                      return null;
                    })()}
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
                    <p className="text-slate-400 font-semibold">Tentor Wali</p>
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
                  <div className="p-3.5 rounded-xl border border-amber-100 bg-amber-50/40 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#EA580C]">{anak.paket_aktif.nama_paket}</span>
                      <StatusBadge status={anak.paket_aktif.status} />
                    </div>
                    <div className="w-full h-2 rounded-full bg-white overflow-hidden border border-amber-100">
                      <div
                        className={`h-full rounded-full ${anak.paket_aktif.status === 'lunas' ? 'bg-emerald-500' : 'bg-[#EA580C]'}`}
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
                <BookOpen className="w-4 h-4 text-[#EA580C]" />
                Materi yang Dipelajari & Kehadiran Terbaru
              </h3>
              <Link to="/ortu/kehadiran" className="text-xs font-semibold text-[#EA580C] hover:underline">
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
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-500">{formatTanggal(item.tanggal)}</span>
                        <span className="text-xs font-semibold text-[#EA580C]">• {item.nama_siswa}</span>
                        <StatusBadge status={item.status} />
                        {(item.jam_datang || item.jam_pulang) && (
                          <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">
                            Datang {item.jam_datang ? formatJam(item.jam_datang) : '-'} • Pulang{' '}
                            {item.jam_pulang ? formatJam(item.jam_pulang) : 'Belum pulang'}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-1">
                        {item.materi_individu || item.materi_hari_ini}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Guru: <strong>{item.nama_guru}</strong> {item.catatan_guru ? `• "${item.catatan_guru}"` : ''}
                      </p>
                    </div>
                    <div className="shrink-0 sm:text-right">{renderDurasiDetail(item)}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Jadwal Pengganti Siswa */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-[#EA580C]" />
                Jadwal Pengganti Siswa
              </h3>
              <Link to="/ortu/jadwal-pengganti" className="text-xs font-semibold text-[#EA580C] hover:underline">
                Lihat Semua
              </Link>
            </div>
            {(data?.jadwal_pengganti || []).length === 0 ? (
              <p className="text-sm text-slate-400 py-2">Belum ada jadwal pengganti yang ditetapkan guru.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.jadwal_pengganti.slice(0, 5).map((jp) => (
                  <div key={jp.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#EA580C]">{jp.nama_siswa}</span>
                        <span className="text-xs text-slate-400">•</span>
                        <span className="text-xs font-semibold text-rose-700">
                          Pengganti tgl {jp.hari_asal ? `${jp.hari_asal}, ` : ''}
                          {formatTanggal(jp.tanggal_asal)}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900">
                        {jp.hari_pengganti ? `${jp.hari_pengganti}, ` : ''}
                        {formatTanggal(jp.tanggal_pengganti)} • {formatJam(jp.jam_mulai)} - {formatJam(jp.jam_selesai)} WIB
                      </p>
                      <p className="text-xs text-slate-500">
                        {jp.nama_kelas || 'Reguler'} {jp.ruangan ? `(${jp.ruangan})` : ''}
                        {jp.nama_guru ? ` • Guru: ${jp.nama_guru}` : ''}
                        {jp.alasan_tidak_masuk ? ` • Alasan: ${jp.alasan_tidak_masuk}` : ''}
                      </p>
                      {jp.catatan && <p className="text-xs text-slate-600 italic">“{jp.catatan}”</p>}
                    </div>
                    <div className="shrink-0">
                      <StatusBadge status={jp.status_kehadiran} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Riwayat SPP & Monthly Report Ringkas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-600" />
                  Riwayat Bayar SPP Terakhir
                </h3>
                <Link to="/ortu/pembayaran" className="text-xs font-semibold text-[#EA580C] hover:underline">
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
                <Link to="/ortu/perkembangan" className="text-xs font-semibold text-[#EA580C] hover:underline">
                  Buka Rapor
                </Link>
              </div>
              <div className="space-y-3">
                {(data?.laporan_terbaru || []).slice(0, 2).map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between text-xs font-bold text-[#EA580C]">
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
