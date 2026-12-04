import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Clock, LogOut, Pencil, Plus, Trash2 } from 'lucide-react';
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
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { formatJam, formatTanggal } from '@/utils/format';

const STATUS_HADIR_OPTIONS = [
  { value: 'hadir', label: 'Hadir' },
  { value: 'izin', label: 'Izin' },
  { value: 'sakit', label: 'Sakit' },
  { value: 'alfa', label: 'Alfa' },
];

const DURASI_FILTER_OPTIONS = [
  { value: '', label: 'Semua Status Durasi' },
  { value: 'ontime', label: 'On Time' },
  { value: 'kekurangan', label: 'Kekurangan Waktu' },
  { value: 'kelebihan', label: 'Kelebihan Waktu' },
];

function getNowHm() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function calcDurasiInfo(jamDatang, jamPulang, targetMenit = 60) {
  if (!jamDatang || !jamPulang) return null;
  const [h1, m1] = String(jamDatang).split(':').map(Number);
  const [h2, m2] = String(jamPulang).split(':').map(Number);
  if ([h1, m1, h2, m2].some(Number.isNaN)) return null;
  const aktual = h2 * 60 + m2 - (h1 * 60 + m1);
  if (aktual < 0) return null;
  const target = Number(targetMenit) || 60;
  const selisih = aktual - target;
  const status = selisih === 0 ? 'ontime' : selisih < 0 ? 'kekurangan' : 'kelebihan';
  return { aktual, target, selisih, status };
}

export function renderDurasiDetail(r) {
  if (r.status !== 'hadir') {
    return <StatusBadge status={r.status} />;
  }
  if (!r.jam_datang && !r.jam_pulang) {
    return <span className="text-xs text-slate-400">Jam belum dicatat</span>;
  }
  if (r.jam_datang && !r.jam_pulang) {
    return (
      <div className="space-y-1">
        <StatusBadge status="sedang_belajar" />
        <p className="text-xs text-slate-500">Target {r.durasi_target_menit || 60} menit</p>
      </div>
    );
  }
  const absSelisih = Math.abs(Number(r.selisih_menit || 0));
  return (
    <div className="space-y-1">
      <StatusBadge status={r.status_durasi || 'ontime'} />
      <p className="text-xs text-slate-600 tabular-nums">
        {r.status_durasi === 'ontime' && `Tepat ${r.durasi_aktual_menit} mnt (Target ${r.durasi_target_menit} mnt)`}
        {r.status_durasi === 'kekurangan' && (
          <span className="text-rose-600 font-medium">
            Kurang {absSelisih} mnt ({r.durasi_aktual_menit}/{r.durasi_target_menit} mnt)
          </span>
        )}
        {r.status_durasi === 'kelebihan' && (
          <span className="text-sky-700 font-medium">
            Lebih +{absSelisih} mnt ({r.durasi_aktual_menit}/{r.durasi_target_menit} mnt)
          </span>
        )}
      </p>
    </div>
  );
}

export function AbsensiSiswaPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [tanggalFilter, setTanggalFilter] = useState('');
  const [durasiFilter, setDurasiFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selectedSiswaLabel, setSelectedSiswaLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    siswa_id: '',
    kelas_id: '',
    tanggal: new Date().toISOString().slice(0, 10),
    status: 'hadir',
    jam_datang: getNowHm(),
    jam_pulang: '',
    durasi_target_menit: 60,
    materi_individu: '',
    catatan_guru: '',
  });

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.ABSENSI_SISWA.LIST, {
          page,
          limit,
          search: debouncedSearch,
          tanggal: tanggalFilter,
          status_durasi: durasiFilter,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, tanggalFilter, durasiFilter, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, tanggalFilter, durasiFilter]);

  const openCreate = () => {
    setEditing(null);
    setSelectedSiswaLabel('');
    setForm({
      siswa_id: '',
      kelas_id: '',
      tanggal: new Date().toISOString().slice(0, 10),
      status: 'hadir',
      jam_datang: getNowHm(),
      jam_pulang: '',
      durasi_target_menit: 60,
      materi_individu: '',
      catatan_guru: '',
    });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setSelectedSiswaLabel(`${row.nama_siswa} (${row.nama_kelas})`);
    setForm({
      siswa_id: row.siswa_id,
      kelas_id: row.kelas_id,
      tanggal: String(row.tanggal || '').slice(0, 10),
      status: row.status || 'hadir',
      jam_datang: row.jam_datang ? String(row.jam_datang).slice(0, 5) : '',
      jam_pulang: row.jam_pulang ? String(row.jam_pulang).slice(0, 5) : '',
      durasi_target_menit: Number(row.durasi_target_menit || 60),
      materi_individu: row.materi_individu || row.materi_hari_ini || '',
      catatan_guru: row.catatan_guru || '',
    });
    setModalOpen(true);
  };

  const handleQuickPulang = async (row) => {
    try {
      await requestPut(API_ENDPOINTS.ABSENSI_SISWA.DETAIL(row.id), {
        jam_pulang: getNowHm(),
      });
      toast.success(`Jam pulang ${row.nama_siswa} dicatat (${getNowHm()})`);
      fetchList(pagination.page, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await requestPut(API_ENDPOINTS.ABSENSI_SISWA.DETAIL(editing.id), form);
        toast.success('Absensi jam belajar siswa diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.ABSENSI_SISWA.LIST, form);
        toast.success('Absensi jam belajar siswa disimpan');
      }
      setModalOpen(false);
      fetchList(pagination.page, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (row) => {
    confirmToast({
      title: 'Hapus Absensi Siswa',
      message: `Hapus catatan absensi ${row.nama_siswa} tanggal ${formatTanggal(row.tanggal)}?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.ABSENSI_SISWA.DETAIL(row.id));
          toast.success('Absensi siswa dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const previewDurasi =
    form.status === 'hadir' ? calcDurasiInfo(form.jam_datang, form.jam_pulang, form.durasi_target_menit) : null;

  const columns = [
    {
      key: 'tanggal',
      label: 'Tanggal',
      render: (r) => <span className="font-medium text-slate-800 whitespace-nowrap">{formatTanggal(r.tanggal)}</span>,
    },
    {
      key: 'nama_siswa',
      label: 'Siswa',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_siswa}</p>
          <p className="text-xs text-slate-500">
            {r.nis} • {r.nama_kelas}
          </p>
        </div>
      ),
    },
    {
      key: 'jam_datang',
      label: 'Jam Datang',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 tabular-nums">
            {r.jam_datang ? formatJam(r.jam_datang) : '-'}
          </p>
          <p className="text-xs text-slate-500">
            {r.jadwal_mulai ? `Jadwal ${formatJam(r.jadwal_mulai)}` : 'Masuk les'}
          </p>
        </div>
      ),
    },
    {
      key: 'jam_pulang',
      label: 'Jam Pulang',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 tabular-nums">
            {r.jam_pulang ? formatJam(r.jam_pulang) : '-'}
          </p>
          <p className="text-xs text-slate-500">
            {r.durasi_aktual_menit != null ? `${r.durasi_aktual_menit} menit belajar` : r.status === 'hadir' ? 'Belum pulang' : '-'}
          </p>
        </div>
      ),
    },
    {
      key: 'status_durasi',
      label: 'Keterangan Durasi',
      render: (r) => renderDurasiDetail(r),
    },
    {
      key: 'materi_individu',
      label: 'Materi & Guru',
      render: (r) => (
        <div className="max-w-xs">
          <p className="text-xs font-semibold text-slate-800 line-clamp-1">{r.materi_individu || r.materi_hari_ini}</p>
          <p className="text-[11px] text-slate-500">{r.nama_guru}</p>
        </div>
      ),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          {r.status === 'hadir' && !r.jam_pulang && (
            <button
              type="button"
              onClick={() => handleQuickPulang(r)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold"
              title="Catat Jam Pulang Sekarang"
            >
              <LogOut className="w-3.5 h-3.5" />
              Pulang Skrg
            </button>
          )}
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#EA580C] hover:bg-amber-50"
            title="Edit Jam Datang / Pulang"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleDelete(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <Layout title="Absensi Jam Belajar Siswa">
      <PageHeader
        title="Absensi Jam Datang & Pulang Siswa"
        subtitle="Diisi oleh guru agar orang tua dapat memantau jam datang, jam pulang, dan durasi belajar (On Time / Kurang / Lebih)"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Catat Jam Siswa
          </button>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        error={error}
        onRetry={() => fetchList(pagination.page, pagination.limit)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama siswa, kelas, guru, atau materi..."
        filters={
          <>
            <div className="w-44">
              <AppDatePicker
                value={tanggalFilter}
                onChange={(val) => setTanggalFilter(val)}
                placeholder="Semua Tanggal"
              />
            </div>
            <div className="w-48">
              <AppSelect
                options={DURASI_FILTER_OPTIONS}
                value={durasiFilter}
                onChange={(val) => setDurasiFilter(val)}
              />
            </div>
          </>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
        emptyTitle="Belum ada catatan jam belajar siswa"
        emptyDescription="Guru dapat mencatat jam datang & pulang siswa di sini atau melalui menu Monitor Harian."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Absensi • ${editing.nama_siswa}` : 'Catat Jam Datang & Pulang Siswa'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editing && (
            <FormField label="Pilih Siswa" required>
              <AsyncApiSelect
                endpoint={API_ENDPOINTS.SISWA.LIST}
                params={{ status: 'aktif' }}
                value={form.siswa_id}
                selectedLabel={selectedSiswaLabel}
                isClearable={false}
                placeholder="Cari nama atau NIS siswa..."
                mapOption={(s) => ({
                  value: s.id,
                  label: `${s.nama_siswa} (${s.nama_kelas || 'Tanpa Kelas'})`,
                  data: s,
                })}
                onChange={(val, s) => {
                  setSelectedSiswaLabel(s ? `${s.nama_siswa} (${s.nama_kelas || 'Tanpa Kelas'})` : '');
                  let targetMenit = 60;
                  if (s?.jam_mulai && s?.jam_selesai) {
                    const info = calcDurasiInfo(String(s.jam_mulai).slice(0, 5), String(s.jam_selesai).slice(0, 5), 60);
                    if (info?.aktual > 0) targetMenit = info.aktual;
                  }
                  setForm((f) => ({
                    ...f,
                    siswa_id: val || '',
                    kelas_id: s?.kelas_id || f.kelas_id,
                    durasi_target_menit: targetMenit,
                  }));
                }}
              />
            </FormField>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Tanggal Belajar" required>
              <AppDatePicker
                value={form.tanggal}
                onChange={(val) => setForm((f) => ({ ...f, tanggal: val }))}
                disabled={Boolean(editing)}
                required
              />
            </FormField>
            <FormField label="Status Kehadiran" required>
              <AppSelect
                options={STATUS_HADIR_OPTIONS}
                value={form.status}
                onChange={(val) => setForm((f) => ({ ...f, status: val }))}
              />
            </FormField>
          </div>

          {form.status === 'hadir' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Jam Datang">
                  <div className="flex gap-1.5">
                    <input
                      type="time"
                      className={inputClass}
                      value={form.jam_datang}
                      onChange={(e) => setForm((f) => ({ ...f, jam_datang: e.target.value }))}
                    />
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, jam_datang: getNowHm() }))}
                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 shrink-0"
                    >
                      Skrg
                    </button>
                  </div>
                </FormField>
                <FormField label="Jam Pulang">
                  <div className="flex gap-1.5">
                    <input
                      type="time"
                      className={inputClass}
                      value={form.jam_pulang}
                      onChange={(e) => setForm((f) => ({ ...f, jam_pulang: e.target.value }))}
                    />
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, jam_pulang: getNowHm() }))}
                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 shrink-0"
                    >
                      Skrg
                    </button>
                  </div>
                </FormField>
                <FormField label="Target Durasi (Menit)">
                  <input
                    type="number"
                    min={15}
                    max={240}
                    className={inputClass}
                    value={form.durasi_target_menit}
                    onChange={(e) => setForm((f) => ({ ...f, durasi_target_menit: Number(e.target.value) || 60 }))}
                  />
                </FormField>
              </div>

              {previewDurasi && (
                <div className="flex items-center justify-between bg-white rounded-lg border border-slate-200 px-3 py-2 text-xs">
                  <span className="font-semibold text-slate-600">
                    Total Durasi: <strong className="text-slate-900">{previewDurasi.aktual} menit</strong> (Target{' '}
                    {previewDurasi.target} menit)
                  </span>
                  <StatusBadge
                    status={previewDurasi.status}
                    label={
                      previewDurasi.status === 'ontime'
                        ? 'On Time'
                        : previewDurasi.status === 'kekurangan'
                          ? `Kekurangan ${Math.abs(previewDurasi.selisih)} mnt`
                          : `Kelebihan +${previewDurasi.selisih} mnt`
                    }
                  />
                </div>
              )}
            </div>
          )}

          <FormField label="Materi yang Dipelajari">
            <input
              type="text"
              placeholder="Contoh: AHE Level 2 Hal 15 / Matematika Pecahan"
              className={inputClass}
              value={form.materi_individu}
              onChange={(e) => setForm((f) => ({ ...f, materi_individu: e.target.value }))}
            />
          </FormField>

          <FormField label="Catatan Guru untuk Orang Tua (Opsional)">
            <textarea
              rows={2}
              className={inputClass}
              value={form.catatan_guru}
              onChange={(e) => setForm((f) => ({ ...f, catatan_guru: e.target.value }))}
              placeholder="Contoh: Ananda tiba tepat waktu, fokus belajar penuh 60 menit."
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
            >
              <Clock className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Absensi'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
