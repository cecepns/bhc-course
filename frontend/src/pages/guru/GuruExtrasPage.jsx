import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, School, Clock, Users, ChevronRight, Wallet } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { useAuth } from '@/hooks/useAuth';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet, requestPost } from '@/utils/request';
import { NAMA_BULAN, formatJam, formatRupiah, formatTanggal } from '@/utils/format';

const HARI_LIST = ['SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'MINGGU'];

function getHariKeys(hariStr) {
  const lower = String(hariStr || '').toLowerCase();
  const matched = HARI_LIST.filter((h) => lower.includes(h.toLowerCase()));
  return matched.length > 0 ? matched : ['LAINNYA'];
}

export function GuruJadwalPage() {
  const { user } = useAuth();
  const [kelasList, setKelasList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedKelas, setSelectedKelas] = useState(null);
  const [loadingSiswa, setLoadingSiswa] = useState(false);
  const [savingAbsen, setSavingAbsen] = useState(false);
  const [tanggalBelajar, setTanggalBelajar] = useState(new Date().toISOString().slice(0, 10));
  const [materiHariIni, setMateriHariIni] = useState('');
  const [siswaRows, setSiswaRows] = useState([]);
  const [honorSaya, setHonorSaya] = useState(null);
  const [sesiMode, setSesiMode] = useState('berjalan'); // 'berjalan' | 'cancel'
  const [cancelForm, setCancelForm] = useState({
    hari_pengganti: 'Sabtu',
    tanggal_pengganti: new Date().toISOString().slice(0, 10),
    jam_mulai: '09:00',
    jam_selesai: '10:30',
    ruangan: 'Ruang 1',
    alasan: '',
  });

  useEffect(() => {
    requestGet(API_ENDPOINTS.GURU_HONOR_SAYA)
      .then((res) => setHonorSaya(res.data || null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    requestGet(API_ENDPOINTS.KELAS.LIST, { limit: 100, guru_id: user?.guru_id || '' })
      .then((res) => {
        const sorted = [...(res.data || [])].sort((a, b) => {
          const timeDiff = String(a.jam_mulai || '').localeCompare(String(b.jam_mulai || ''));
          if (timeDiff !== 0) return timeDiff;
          return Number(a.id) - Number(b.id);
        });
        setKelasList(sorted);
      })
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [user?.guru_id]);

  const groupedByDay = [...HARI_LIST, 'LAINNYA']
    .map((day) => ({
      day,
      items: kelasList.filter((k) => getHariKeys(k.hari).includes(day)),
    }))
    .filter((g) => g.items.length > 0);

  const openKelasDetail = async (k) => {
    setSelectedKelas(k);
    setSesiMode('berjalan');
    setTanggalBelajar(new Date().toISOString().slice(0, 10));
    setMateriHariIni('');
    setLoadingSiswa(true);
    try {
      const res = await requestGet(API_ENDPOINTS.KELAS.SISWA(k.id));
      const defaultDatang = k.jam_mulai ? String(k.jam_mulai).slice(0, 5) : '09:00';
      const defaultPulang = k.jam_selesai ? String(k.jam_selesai).slice(0, 5) : '10:30';
      setSiswaRows(
        (res.data || []).map((s) => ({
          siswa_id: s.id,
          nama_siswa: s.nama_siswa,
          status: 'hadir',
          jam_datang: defaultDatang,
          jam_pulang: defaultPulang,
          catatan_guru: '',
          absensi_terakhir_status: s.absensi_terakhir_status,
          absensi_terakhir_durasi: s.absensi_terakhir_durasi,
        }))
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingSiswa(false);
    }
  };

  const handleSimpanAbsensiKelas = async (e) => {
    e.preventDefault();
    if (!selectedKelas) return;
    if (sesiMode === 'cancel') {
      setSavingAbsen(true);
      try {
        const firstSiswa = siswaRows[0];
        if (firstSiswa) {
          await requestPost(API_ENDPOINTS.JADWAL_PENGGANTI.LIST, {
            siswa_id: firstSiswa.siswa_id,
            kelas_id: selectedKelas.id,
            guru_id: user?.guru_id || selectedKelas.guru_id,
            tanggal_asal: tanggalBelajar,
            tanggal_pengganti: cancelForm.tanggal_pengganti,
            hari_pengganti: cancelForm.hari_pengganti,
            jam_mulai: cancelForm.jam_mulai,
            jam_selesai: cancelForm.jam_selesai,
            ruangan: cancelForm.ruangan,
            alasan_tidak_masuk: cancelForm.alasan || 'Kelas Cancel / Diganti',
          });
        }
        toast.success('Kelas Cancel & jadwal pengganti berhasil dicatat');
        setSelectedKelas(null);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setSavingAbsen(false);
      }
      return;
    }
    if (!materiHariIni.trim()) {
      toast.error('Materi belajar wajib diisi');
      return;
    }
    setSavingAbsen(true);
    try {
      await requestPost(API_ENDPOINTS.MONITOR_HARIAN.LIST, {
        tanggal: tanggalBelajar,
        kelas_id: selectedKelas.id,
        guru_id: user?.guru_id || selectedKelas.guru_id,
        materi_hari_ini: materiHariIni.trim(),
        status_sesi: 'terlaksana',
        siswa_absensi: siswaRows.map((s) => ({
          siswa_id: s.siswa_id,
          status: s.status,
          jam_datang: s.status === 'hadir' ? s.jam_datang : null,
          jam_pulang: s.status === 'hadir' ? s.jam_pulang : null,
          catatan_guru: s.catatan_guru,
        })),
      });
      toast.success('Absensi & catatan tentor berhasil disimpan');
      setSelectedKelas(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingAbsen(false);
    }
  };

  return (
    <Layout title="Jadwal Mengajar Saya ">
      <PageHeader
        title="Jadwal Kelas & Mengajar"
        subtitle="Klik kartu kelas untuk mencatat tanggal belajar, materi, status kehadiran siswa, dan catatan tentor"
      />
      {honorSaya && (
        <div className="mb-5 bg-gradient-to-r from-amber-50 to-orange-50 border border-orange-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#EA580C] text-white flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </span>
            <div>
              <p className="text-xs font-semibold text-slate-600">
                Perkiraan Honor Bulan Ini ({NAMA_BULAN[(honorSaya.bulan || 1) - 1]} {honorSaya.tahun})
              </p>
              <p className="text-sm font-bold text-slate-900">
                {honorSaya.jumlah_pertemuan} Pertemuan Selesai Mengajar
              </p>
            </div>
          </div>
          <p className="text-xl font-extrabold text-[#EA580C] tabular-nums">
            {formatRupiah(honorSaya.total_honor)}
          </p>
        </div>
      )}
      {loading ? (
        <div className="h-40 rounded-2xl bg-slate-200/70 animate-pulse" />
      ) : (
        <div className="space-y-6">
          {groupedByDay.map((group) => (
            <div key={group.day} className="space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5">
                <h2 className="text-sm font-extrabold tracking-wider text-[#EA580C] uppercase">
                  {group.day}
                </h2>
                <span className="text-xs font-semibold text-slate-400">({group.items.length} kelas)</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.items.map((k) => (
                  <button
                    key={`${group.day}-${k.id}`}
                    type="button"
                    onClick={() => openKelasDetail(k)}
                    className="text-left bg-white rounded-2xl border border-slate-200/80 hover:border-orange-300 hover:shadow-md p-5 shadow-xs space-y-3 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <StatusBadge status={k.kategori} />
                      <span className="text-xs font-bold text-slate-500 tabular-nums">
                        {k.terisi} / {k.kapasitas_maksimal} Siswa
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                          <School className="w-4 h-4 text-[#EA580C]" />
                          {k.nama_kelas}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">{k.nama_program}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                    </div>
                    <div className="text-xs text-slate-600 pt-2 border-t border-slate-100 space-y-1">
                      <p className="flex items-center gap-1.5 font-medium">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {k.hari} • {formatJam(k.jam_mulai)} - {formatJam(k.jam_selesai)}
                      </p>
                      <p>Ruangan: {k.ruangan}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selectedKelas)}
        onClose={() => setSelectedKelas(null)}
        title={`Absensi & Catatan Kelas — ${selectedKelas?.nama_kelas || ''}`}
        size="full"
      >
        {loadingSiswa ? (
          <div className="h-32 rounded-xl bg-slate-100 animate-pulse" />
        ) : (
          <form onSubmit={handleSimpanAbsensiKelas} className="space-y-4">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setSesiMode('berjalan')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold ${
                  sesiMode === 'berjalan' ? 'bg-[#EA580C] text-white' : 'text-slate-600'
                }`}
              >
                Kelas Berjalan
              </button>
              <button
                type="button"
                onClick={() => setSesiMode('cancel')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold ${
                  sesiMode === 'cancel' ? 'bg-rose-600 text-white' : 'text-slate-600'
                }`}
              >
                Kelas Cancel / Diganti
              </button>
            </div>

            {sesiMode === 'cancel' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-rose-50/50 border border-rose-200 rounded-xl p-4">
                <FormField label="Diganti Hari" required>
                  <select
                    className={inputClass}
                    value={cancelForm.hari_pengganti}
                    onChange={(e) => setCancelForm((f) => ({ ...f, hari_pengganti: e.target.value }))}
                  >
                    {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Tanggal Pengganti" required>
                  <AppDatePicker
                    value={cancelForm.tanggal_pengganti}
                    onChange={(val) => setCancelForm((f) => ({ ...f, tanggal_pengganti: val }))}
                    required
                  />
                </FormField>
                <FormField label="Jam Mulai Pengganti" required>
                  <input
                    type="time"
                    className={inputClass}
                    value={cancelForm.jam_mulai}
                    onChange={(e) => setCancelForm((f) => ({ ...f, jam_mulai: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField label="Jam Selesai Pengganti" required>
                  <input
                    type="time"
                    className={inputClass}
                    value={cancelForm.jam_selesai}
                    onChange={(e) => setCancelForm((f) => ({ ...f, jam_selesai: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField label="Ruangan" required>
                  <input
                    type="text"
                    className={inputClass}
                    value={cancelForm.ruangan}
                    onChange={(e) => setCancelForm((f) => ({ ...f, ruangan: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField label="Alasan Cancel">
                  <input
                    type="text"
                    placeholder="cth: Siswa berhalangan / tentor izin"
                    className={inputClass}
                    value={cancelForm.alasan}
                    onChange={(e) => setCancelForm((f) => ({ ...f, alasan: e.target.value }))}
                  />
                </FormField>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Tanggal Belajar" required>
                    <AppDatePicker value={tanggalBelajar} onChange={setTanggalBelajar} required />
                  </FormField>
                  <FormField label="Materi" required>
                    <input
                      type="text"
                      placeholder="Materi yang diajarkan hari ini..."
                      className={inputClass}
                      value={materiHariIni}
                      onChange={(e) => setMateriHariIni(e.target.value)}
                      required
                    />
                  </FormField>
                </div>
              </>
            )}

            {sesiMode === 'berjalan' && (siswaRows.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400 border border-slate-200 rounded-xl">
                <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                Belum ada siswa terdaftar di kelas ini.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                      <th className="px-3.5 py-2.5">Nama Siswa</th>
                      <th className="px-3.5 py-2.5 w-44">Status Kehadiran</th>
                      <th className="px-3.5 py-2.5">Catatan Tentor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {siswaRows.map((s, idx) => (
                      <tr key={s.siswa_id} className="bg-white">
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                          {idx + 1}. {s.nama_siswa}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <select
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-semibold text-slate-700"
                            value={s.status}
                            onChange={(e) => {
                              const next = [...siswaRows];
                              next[idx] = { ...next[idx], status: e.target.value };
                              setSiswaRows(next);
                            }}
                          >
                            <option value="hadir">Hadir</option>
                            <option value="izin">Izin</option>
                            <option value="sakit">Sakit</option>
                            <option value="alfa">Tidak Hadir</option>
                          </select>
                        </td>
                        <td className="px-3.5 py-2.5 min-w-[260px]">
                          <textarea
                            rows={2}
                            placeholder="Catatan perkembangan siswa..."
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 resize-y leading-relaxed"
                            value={s.catatan_guru}
                            onChange={(e) => {
                              const next = [...siswaRows];
                              next[idx] = { ...next[idx], catatan_guru: e.target.value };
                              setSiswaRows(next);
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedKelas(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingAbsen || siswaRows.length === 0}
                className="px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold disabled:opacity-60"
              >
                {savingAbsen ? 'Menyimpan...' : 'Simpan Absensi & Catatan'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </Layout>
  );
}

export function GuruIzinPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    tanggal_mulai: new Date().toISOString().slice(0, 10),
    tanggal_selesai: new Date().toISOString().slice(0, 10),
    jenis: 'izin',
    alasan: '',
  });

  const fetchList = useCallback(async (page = 1, limit = pagination.limit) => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.IZIN.LIST, { page, limit });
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await requestPost(API_ENDPOINTS.IZIN.LIST, form);
      toast.success('Pengajuan izin dikirim');
      setModalOpen(false);
      fetchList(1, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    { key: 'jenis', label: 'Jenis', render: (r) => <StatusBadge status={r.jenis} /> },
    {
      key: 'tanggal',
      label: 'Tanggal',
      render: (r) => `${formatTanggal(r.tanggal_mulai)} - ${formatTanggal(r.tanggal_selesai)}`,
    },
    { key: 'alasan', label: 'Alasan' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <Layout title="Pengajuan Izin">
      <PageHeader
        title="Pengajuan Izin Saya"
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">
            <Plus className="w-4 h-4" />
            Ajukan Izin
          </button>
        }
      />
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Ajukan Izin / Cuti" size="sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Jenis" required>
            <AppSelect
              value={form.jenis}
              onChange={(val) => setForm((f) => ({ ...f, jenis: val }))}
              options={[
                { value: 'izin', label: 'Izin' },
                { value: 'sakit', label: 'Sakit' },
                { value: 'cuti', label: 'Cuti' },
              ]}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Mulai" required>
              <AppDatePicker value={form.tanggal_mulai} onChange={(val) => setForm((f) => ({ ...f, tanggal_mulai: val }))} required />
            </FormField>
            <FormField label="Selesai" required>
              <AppDatePicker value={form.tanggal_selesai} onChange={(val) => setForm((f) => ({ ...f, tanggal_selesai: val }))} required />
            </FormField>
          </div>
          <FormField label="Alasan" required>
            <textarea rows={3} className={inputClass} value={form.alasan} onChange={(e) => setForm((f) => ({ ...f, alasan: e.target.value }))} required />
          </FormField>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">Kirim</button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}

export function GuruSlipGajiPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const fetchList = useCallback(async (page = 1, limit = pagination.limit) => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.GAJI.REGISTER, { page, limit });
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
    { key: 'no_slip', label: 'No. Slip', render: (r) => <span className="font-mono font-bold text-xs">{r.no_slip}</span> },
    { key: 'periode', label: 'Periode', render: (r) => `${NAMA_BULAN[r.bulan - 1]} ${r.tahun}` },
    { key: 'skema_gaji', label: 'Skema', render: (r) => <StatusBadge status={r.skema_gaji} /> },
    { key: 'gaji_pokok', label: 'Gaji Pokok', render: (r) => <span className="tabular-nums">{formatRupiah(r.gaji_pokok)}</span> },
    { key: 'bonus', label: 'Bonus', render: (r) => <span className="text-emerald-600 tabular-nums">+{formatRupiah(r.total_bonus)}</span> },
    { key: 'kasbon', label: 'Kasbon', render: (r) => <span className="text-rose-600 tabular-nums">-{formatRupiah(r.total_kasbon)}</span> },
    { key: 'gaji_bersih', label: 'Gaji Bersih', render: (r) => <span className="font-extrabold text-[#EA580C] tabular-nums">{formatRupiah(r.gaji_bersih)}</span> },
  ];

  return (
    <Layout title="Slip Gaji Saya">
      <PageHeader title="Riwayat Slip Gaji Saya" />
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />
    </Layout>
  );
}
