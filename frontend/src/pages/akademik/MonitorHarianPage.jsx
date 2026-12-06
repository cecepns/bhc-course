import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Eye, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect, AsyncApiSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost } from '@/utils/request';
import { formatJam, formatTanggal } from '@/utils/format';

function calcDurasiPreview(jamDatang, jamPulang, targetMenit = 60) {
  if (!jamDatang || !jamPulang) return null;
  const [h1, m1] = String(jamDatang).split(':').map(Number);
  const [h2, m2] = String(jamPulang).split(':').map(Number);
  if ([h1, m1, h2, m2].some(Number.isNaN)) return null;
  const diff = h2 * 60 + m2 - (h1 * 60 + m1);
  if (diff < 0) return null;
  const selisih = diff - (Number(targetMenit) || 60);
  const status = selisih === 0 ? 'ontime' : selisih < 0 ? 'kekurangan' : 'kelebihan';
  return { aktual: diff, selisih, status };
}

export function MonitorHarianPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);

  const [kelasList, setKelasList] = useState([]);
  const [guruList, setGuruList] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailModal, setDetailModal] = useState(null);

  const [form, setForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    kelas_id: '',
    guru_id: user?.guru_id || '',
    status_sesi: 'terlaksana',
    materi_hari_ini: '',
    catatan_kelas: '',
    siswa_absensi: [],
  });
  const [saving, setSaving] = useState(false);

  const fetchRefs = useCallback(async () => {
    try {
      const [kRes, gRes] = await Promise.all([
        requestGet(API_ENDPOINTS.KELAS.LIST, { limit: 100, status: 'aktif' }),
        requestGet(API_ENDPOINTS.GURU.LIST, { limit: 100, status: 'aktif' }),
      ]);
      setKelasList(kRes.data || []);
      setGuruList(gRes.data || []);
    } catch {
      // Ignore
    }
  }, []);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      try {
        const res = await requestGet(API_ENDPOINTS.MONITOR_HARIAN.LIST, { page, limit, search: debouncedSearch });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, pagination.limit]
  );

  useEffect(() => {
    fetchRefs();
  }, [fetchRefs]);

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch]);

  const handleKelasChange = async (kelasId) => {
    const selectedKelas = kelasList.find((k) => String(k.id) === String(kelasId));
    const defaultDatang = selectedKelas?.jam_mulai ? String(selectedKelas.jam_mulai).slice(0, 5) : '09:00';
    const defaultPulang = selectedKelas?.jam_selesai ? String(selectedKelas.jam_selesai).slice(0, 5) : '10:00';
    const preview = calcDurasiPreview(defaultDatang, defaultPulang, 60);
    const defaultTarget = preview?.aktual > 0 ? preview.aktual : 60;

    setForm((f) => ({
      ...f,
      kelas_id: kelasId,
      guru_id: user?.guru_id || selectedKelas?.guru_id || f.guru_id,
    }));
    if (!kelasId) {
      setForm((f) => ({ ...f, siswa_absensi: [] }));
      return;
    }
    try {
      const res = await requestGet(API_ENDPOINTS.SISWA.LIST, { kelas_id: kelasId, status: 'aktif', limit: 50 });
      const mapped = (res.data || []).map((s) => ({
        siswa_id: s.id,
        nama_siswa: s.nama_siswa,
        status: 'hadir',
        jam_datang: defaultDatang,
        jam_pulang: defaultPulang,
        durasi_target_menit: defaultTarget,
        materi_individu: '',
        catatan_guru: '',
      }));
      setForm((f) => ({ ...f, siswa_absensi: mapped }));
    } catch {
      // Ignore
    }
  };

  const openDetail = async (id) => {
    try {
      const res = await requestGet(API_ENDPOINTS.MONITOR_HARIAN.DETAIL(id));
      setDetailModal(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await requestPost(API_ENDPOINTS.MONITOR_HARIAN.LIST, form);
      toast.success('Monitor harian & materi belajar tersimpan');
      setModalOpen(false);
      fetchList(1, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'tanggal', label: 'Tanggal', render: (r) => <span className="font-semibold">{formatTanggal(r.tanggal)}</span> },
    {
      key: 'nama_kelas',
      label: 'Kelas & Tentor',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">
            {r.nama_kelas}
            {r.status_sesi === 'siswa_tidak_hadir' && (
              <span className="ml-1.5 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                Siswa Tdk Hadir
              </span>
            )}
          </p>
          <p className="text-xs text-slate-500">{r.nama_guru}</p>
        </div>
      ),
    },
    {
      key: 'materi_hari_ini',
      label: 'Materi Hari Ini',
      render: (r) => <p className="text-sm text-slate-800 max-w-md line-clamp-2">{r.materi_hari_ini}</p>,
    },
    {
      key: 'kehadiran',
      label: 'Hadir',
      render: (r) => (
        <span className="font-bold text-emerald-700 tabular-nums">
          {r.jumlah_hadir}/{r.total_dicatat} siswa
        </span>
      ),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openDetail(r.id)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#EA580C] hover:bg-amber-50"
            title="Lihat Detail"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              confirmToast({
                title: 'Hapus Catatan Sesi',
                message: 'Hapus catatan monitor harian ini?',
                onConfirm: async () => {
                  await requestDelete(API_ENDPOINTS.MONITOR_HARIAN.DETAIL(r.id));
                  toast.success('Sesi dihapus');
                  fetchList(pagination.page, pagination.limit);
                },
              })
            }
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <Layout title="Monitor Harian & Materi">
      <PageHeader
        title="Monitor Harian Belajar"
        subtitle="Catatan kehadiran, materi hari ini, dan tentor pengajar otomatis tampil di Portal Siswa & Orang Tua"
        actions={
          <button
            type="button"
            onClick={() => {
              setForm({
                tanggal: new Date().toISOString().slice(0, 10),
                kelas_id: '',
                guru_id: user?.guru_id || '',
                status_sesi: 'terlaksana',
                materi_hari_ini: '',
                catatan_kelas: '',
                siswa_absensi: [],
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Catat Sesi Hari Ini
          </button>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari materi, kelas, atau tentor..."
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      {/* Modal Input Monitor Harian */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Input Monitor Harian & Absensi Siswa" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Tanggal" required>
              <AppDatePicker
                value={form.tanggal}
                onChange={(val) => setForm((f) => ({ ...f, tanggal: val }))}
                required
              />
            </FormField>
            <FormField label="Kelas" required>
              <AsyncApiSelect
                endpoint={API_ENDPOINTS.KELAS.LIST}
                params={{ status: 'aktif' }}
                value={form.kelas_id}
                isClearable={false}
                placeholder="Cari kelas..."
                mapOption={(k) => ({ value: k.id, label: k.nama_kelas, data: k })}
                onChange={(val) => handleKelasChange(val)}
              />
            </FormField>
            <FormField label="Tentor Pengajar" required>
              <AsyncApiSelect
                endpoint={API_ENDPOINTS.GURU.LIST}
                params={{ status: 'aktif' }}
                value={form.guru_id}
                isClearable={false}
                isDisabled={user?.role === 'guru' && Boolean(user?.guru_id)}
                placeholder="Cari tentor..."
                mapOption={(g) => ({ value: g.id, label: g.nama, data: g })}
                onChange={(val) => setForm((f) => ({ ...f, guru_id: val }))}
              />
            </FormField>
          </div>

          <FormField label="Status Pelaksanaan Sesi" required>
            <AppSelect
              value={form.status_sesi}
              isSearchable={false}
              onChange={(val) => setForm((f) => ({ ...f, status_sesi: val }))}
              options={[
                { value: 'terlaksana', label: 'Terlaksana Normal (Siswa Hadir)' },
                { value: 'siswa_tidak_hadir', label: 'Siswa Tidak Hadir (Honor Khusus)' },
              ]}
            />
          </FormField>

          <FormField label="Materi yang Dipelajari Hari Ini" required>
            <input
              type="text"
              placeholder="Cth: Modul AHE Level 2 Hal 14-16: Suku kata tertutup"
              className={inputClass}
              value={form.materi_hari_ini}
              onChange={(e) => setForm((f) => ({ ...f, materi_hari_ini: e.target.value }))}
              required
            />
          </FormField>

          <FormField label="Catatan Kelas">
            <textarea
              rows={2}
              className={inputClass}
              value={form.catatan_kelas}
              onChange={(e) => setForm((f) => ({ ...f, catatan_kelas: e.target.value }))}
            />
          </FormField>

          {form.siswa_absensi.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-4 py-2 text-xs font-bold text-slate-600 uppercase">
                Daftar Hadir, Jam Datang / Pulang &amp; Catatan per Siswa
              </div>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {form.siswa_absensi.map((item, idx) => {
                  const preview =
                    item.status === 'hadir'
                      ? calcDurasiPreview(item.jam_datang, item.jam_pulang, item.durasi_target_menit)
                      : null;
                  return (
                    <div key={item.siswa_id} className="p-3 space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <div className="sm:col-span-4 text-sm font-semibold text-slate-800">{item.nama_siswa}</div>
                        <div className="sm:col-span-3">
                          <AppSelect
                            value={item.status}
                            isSearchable={false}
                            options={[
                              { value: 'hadir', label: 'Hadir' },
                              { value: 'izin', label: 'Izin' },
                              { value: 'sakit', label: 'Sakit' },
                              { value: 'alfa', label: 'Alfa' },
                            ]}
                            onChange={(val) => {
                              const next = [...form.siswa_absensi];
                              next[idx].status = val;
                              setForm((f) => ({ ...f, siswa_absensi: next }));
                            }}
                          />
                        </div>
                        <div className="sm:col-span-5">
                          <input
                            type="text"
                            placeholder="Catatan khusus anak (opsional)"
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200"
                            value={item.catatan_guru}
                            onChange={(e) => {
                              const next = [...form.siswa_absensi];
                              next[idx].catatan_guru = e.target.value;
                              setForm((f) => ({ ...f, siswa_absensi: next }));
                            }}
                          />
                        </div>
                      </div>
                      {item.status === 'hadir' && (
                        <div className="flex flex-wrap items-center gap-2 pl-1 text-xs">
                          <label className="inline-flex items-center gap-1 text-slate-500">
                            Datang:
                            <input
                              type="time"
                              className="px-2 py-1 rounded-lg border border-slate-200 text-slate-800 font-semibold"
                              value={item.jam_datang || ''}
                              onChange={(e) => {
                                const next = [...form.siswa_absensi];
                                next[idx].jam_datang = e.target.value;
                                setForm((f) => ({ ...f, siswa_absensi: next }));
                              }}
                            />
                          </label>
                          <label className="inline-flex items-center gap-1 text-slate-500">
                            Pulang:
                            <input
                              type="time"
                              className="px-2 py-1 rounded-lg border border-slate-200 text-slate-800 font-semibold"
                              value={item.jam_pulang || ''}
                              onChange={(e) => {
                                const next = [...form.siswa_absensi];
                                next[idx].jam_pulang = e.target.value;
                                setForm((f) => ({ ...f, siswa_absensi: next }));
                              }}
                            />
                          </label>
                          <label className="inline-flex items-center gap-1 text-slate-500">
                            Target (mnt):
                            <input
                              type="number"
                              min={15}
                              max={240}
                              className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-slate-800 font-semibold tabular-nums"
                              value={item.durasi_target_menit || 60}
                              onChange={(e) => {
                                const next = [...form.siswa_absensi];
                                next[idx].durasi_target_menit = Number(e.target.value) || 60;
                                setForm((f) => ({ ...f, siswa_absensi: next }));
                              }}
                            />
                          </label>
                          {preview && (
                            <span className="inline-flex items-center gap-1.5">
                              <StatusBadge
                                status={preview.status}
                                label={
                                  preview.status === 'ontime'
                                    ? `On Time (${preview.aktual} mnt)`
                                    : preview.status === 'kekurangan'
                                      ? `Kurang ${Math.abs(preview.selisih)} mnt (${preview.aktual} mnt)`
                                      : `Lebih +${preview.selisih} mnt (${preview.aktual} mnt)`
                                }
                              />
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">
              {saving ? 'Menyimpan...' : 'Simpan Monitor'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Detail Monitor */}
      <Modal open={Boolean(detailModal)} onClose={() => setDetailModal(null)} title="Detail Sesi Belajar" size="md">
        {detailModal && (
          <div className="space-y-4">
            <div className="bg-slate-50 rounded-xl p-4 text-sm space-y-1">
              <p><strong>Tanggal:</strong> {formatTanggal(detailModal.tanggal)}</p>
              <p><strong>Kelas:</strong> {detailModal.nama_kelas} • <strong>Guru:</strong> {detailModal.nama_guru}</p>
              <p><strong>Materi:</strong> {detailModal.materi_hari_ini}</p>
              {detailModal.catatan_kelas && <p><strong>Catatan:</strong> {detailModal.catatan_kelas}</p>}
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {(detailModal.siswa_list || []).map((s) => (
                <div key={s.id} className="p-3 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{s.nama_siswa}</p>
                    {(s.jam_datang || s.jam_pulang) && (
                      <p className="text-xs text-slate-600 font-medium mt-0.5 tabular-nums">
                        Datang: {s.jam_datang ? formatJam(s.jam_datang) : '-'} • Pulang: {s.jam_pulang ? formatJam(s.jam_pulang) : 'Belum pulang'}
                        {s.durasi_aktual_menit != null ? ` (${s.durasi_aktual_menit} mnt)` : ''}
                      </p>
                    )}
                    {s.catatan_guru && <p className="text-xs text-slate-500">{s.catatan_guru}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={s.status} />
                    {s.status_durasi && <StatusBadge status={s.status_durasi} />}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
}
