import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Trophy, Clock, BookCheck } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet } from '@/utils/request';
import { NAMA_BULAN } from '@/utils/format';
import { AppSelect } from '@/components/AppSelect';
import { BULAN_OPTIONS } from '@/utils/options';

export function LeaderboardGuruPage() {
  const now = new Date();
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.ABSENSI_GURU.LEADERBOARD, { bulan, tahun });
      setRows(res.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <Layout title="Leaderboard Kedisiplinan Tentor">
      <PageHeader
        title="Leaderboard Kedisiplinan Tentor"
        actions={
          <div className="flex items-center gap-2">
            <div className="w-36">
              <AppSelect options={BULAN_OPTIONS} value={bulan} onChange={(val) => setBulan(Number(val))} />
            </div>
            <input type="number" value={tahun} onChange={(e) => setTahun(Number(e.target.value))} className="w-24 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white" />
          </div>
        }
      />

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-2xl bg-slate-200/70 animate-pulse" />)}
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((g, idx) => {
            const totalHadir = Number(g.total_hadir || 0);
            const tepatWaktu = Number(g.tepat_waktu || 0);
            const pctOnTime = totalHadir > 0 ? Math.round((tepatWaktu / totalHadir) * 100) : 0;

            return (
              <div
                key={g.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center font-extrabold text-base shrink-0 ${
                      idx === 0
                        ? 'bg-amber-100 text-amber-700'
                        : idx === 1
                        ? 'bg-slate-200 text-slate-700'
                        : 'bg-amber-50 text-[#EA580C]'
                    }`}
                  >
                    {idx === 0 ? <Trophy className="w-5 h-5" /> : `#${idx + 1}`}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{g.nama}</h3>
                    <p className="text-xs text-slate-500">{g.nip} • {g.jabatan}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 text-center sm:text-right">
                  <div>
                    <p className="text-[11px] text-slate-400 font-semibold uppercase">Kehadiran</p>
                    <p className="text-sm font-extrabold text-slate-900 tabular-nums">{totalHadir} hari</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400 font-semibold uppercase flex items-center sm:justify-end gap-1">
                      <Clock className="w-3 h-3" /> Tepat Waktu
                    </p>
                    <p className="text-sm font-extrabold text-emerald-600 tabular-nums">
                      {tepatWaktu} ({pctOnTime}%)
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400 font-semibold uppercase flex items-center sm:justify-end gap-1">
                      <BookCheck className="w-3 h-3" /> Sesi Kelas
                    </p>
                    <p className="text-sm font-extrabold text-[#EA580C] tabular-nums">
                      {g.total_sesi_mengajar} sesi
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Layout>
  );
}
