import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarClock, CheckCircle2, MessageCircle, Pencil, Plus, Trash2, XCircle } from 'lucide-react';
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
import { buildWhatsAppUrl, formatJam, formatTanggal } from '@/utils/format';

const STATUS_PENGGANTI_OPTIONS = [
  { value: 'terjadwal', label: 'Terjadwal' },
  { value: 'hadir', label: 'Hadir' },
  { value: 'tidak_hadir', label: 'Tidak Hadir' },
  { value: 'batal', label: 'Dibatalkan' },
];

const STATUS_FILTER_OPTIONS = [{ value: '', label: 'Semua Status Kehadiran' }, ...STATUS_PENGGANTI_OPTIONS];

const INITIAL_FORM = {
  siswa_id: '',
  kelas_id: '',
  tanggal_asal: new Date().toISOString().slice(0, 10),
  alasan_tidak_masuk: '',
  tanggal_pengganti: new Date().toISOString().slice(0, 10),
  jam_mulai: '10:00',
  jam_selesai: '11:00',
  ruangan: '',
  status_kehadiran: 'terjadwal',
  catatan: '',
};

export function JadwalPenggantiPage() {
  const { user } = useAuth();
  const canManage = ['owner', 'admin', 'guru'].includes(user?.role);

  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [statusFilter, setStatusFilter] = useState('');

  const [settings, setSettings] = useState({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selectedSiswaLabel, setSelectedSiswaLabel] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.JADWAL_PENGGANTI.LIST, {
          page,
          limit,
          search: debouncedSearch,
          status_kehadiran: statusFilter,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, statusFilter, pagination.limit]
  );

  useEffect(() => {
    requestGet(API_ENDPOINTS.PENGATURAN)
      .then((res) => setSettings(res.data || {}))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setSelectedSiswaLabel('');
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setSelectedSiswaLabel(`${row.nama_siswa} (${row.nama_kelas || 'Reguler'})`);
    setForm({
      siswa_id: row.siswa_id,
      kelas_id: row.kelas_id || '',
      tanggal_asal: String(row.tanggal_asal || '').slice(0, 10),
      alasan_tidak_masuk: row.alasan_tidak_masuk || '',
      tanggal_pengganti: String(row.tanggal_pengganti || '').slice(0, 10),
      jam_mulai: row.jam_mulai ? String(row.jam_mulai).slice(0, 5) : '10:00',
      jam_selesai: row.jam_selesai ? String(row.jam_selesai).slice(0, 5) : '11:00',
      ruangan: row.ruangan || '',
      status_kehadiran: row.status_kehadiran || 'terjadwal',
      catatan: row.catatan || '',
    });
    setModalOpen(true);
  };

  const handleQuickStatus = async (row, nextStatus) => {
    try {
      await requestPut(API_ENDPOINTS.JADWAL_PENGGANTI.DETAIL(row.id), {
        status_kehadiran: nextStatus,
      });
      toast.success(
        nextStatus === 'hadir'
          ? `${row.nama_siswa} ditandai HADIR di jadwal pengganti`
          : `${row.nama_siswa} ditandai TIDAK HADIR di jadwal pengganti`
      );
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
        await requestPut(API_ENDPOINTS.JADWAL_PENGGANTI.DETAIL(editing.id), form);
        toast.success('Jadwal pengganti diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.JADWAL_PENGGANTI.LIST, form);
        toast.success('Jadwal pengganti siswa ditetapkan');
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
      title: 'Hapus Jadwal Pengganti',
      message: `Hapus jadwal pengganti ${row.nama_siswa} tanggal ${formatTanggal(row.tanggal_pengganti)}?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.JADWAL_PENGGANTI.DETAIL(row.id));
          toast.success('Jadwal pengganti dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const buildWaUrl = (row) => {
    const lembaga = settings.nama_lembaga || 'Rumah Belajar Anak Hebat';
    const msg = `Halo Bapak/Ibu ${row.nama_ortu || 'Orang Tua'} dari Ananda *${row.nama_siswa}*,\n\nKami informasikan *Jadwal Pengganti Les* atas ketidakhadiran pada hari *${row.hari_asal || '-'}, ${formatTanggal(row.tanggal_asal)}*${row.alasan_tidak_masuk ? ` (${row.alasan_tidak_masuk})` : ''}:\n\n• Hari/Tanggal Pengganti: *${row.hari_pengganti || '-'}, ${formatTanggal(row.tanggal_pengganti)}*\n• Jam Belajar: *${formatJam(row.jam_mulai)} - ${formatJam(row.jam_selesai)} WIB*\n• Kelas / Ruangan: ${row.nama_kelas || 'Reguler'} (${row.ruangan || '-'})\n• Guru Pengajar: ${row.nama_guru || '-'}\n\nTerima kasih atas kerja samanya.\n${lembaga}`;
    return buildWhatsAppUrl(row.no_hp_ortu, msg);
  };

  const columns = [
    {
      key: 'nama_siswa',
      label: 'Siswa & Kelas',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_siswa}</p>
          <p className="text-xs text-slate-500">
            {r.nama_kelas || 'Reguler'}
            {r.jadwal_rutin ? ` • Rutin: ${r.jadwal_rutin}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'tanggal_asal',
      label: 'Jadwal Berhalangan',
      render: (r) => (
        <div>
          <p className="text-xs font-bold text-rose-700">
            {r.hari_asal ? `${r.hari_asal}, ` : ''}
            {formatTanggal(r.tanggal_asal)}
          </p>
          {r.alasan_tidak_masuk && <p className="text-xs text-slate-500 mt-0.5 max-w-xs">{r.alasan_tidak_masuk}</p>}
        </div>
      ),
    },
    {
      key: 'tanggal_pengganti',
      label: 'Jadwal Pengganti',
      render: (r) => (
        <div>
          <p className="text-sm font-bold text-[#7C1248]">
            {r.hari_pengganti ? `${r.hari_pengganti}, ` : ''}
            {formatTanggal(r.tanggal_pengganti)}
          </p>
          <p className="text-xs font-semibold text-slate-700 tabular-nums">
            {formatJam(r.jam_mulai)} - {formatJam(r.jam_selesai)} WIB
            {r.ruangan ? ` • ${r.ruangan}` : ''}
          </p>
          {r.nama_guru && <p className="text-[11px] text-slate-500">Guru: {r.nama_guru}</p>}
        </div>
      ),
    },
    {
      key: 'status_kehadiran',
      label: 'Kehadiran Pengganti',
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge status={r.status_kehadiran} />
          {r.catatan && <p className="text-xs text-slate-500 max-w-xs line-clamp-2">{r.catatan}</p>}
        </div>
      ),
    },
    ...(canManage
      ? [
          {
            key: 'aksi',
            label: 'Aksi',
            className: 'text-right',
            cellClassName: 'text-right whitespace-nowrap',
            render: (r) => (
              <div className="inline-flex items-center gap-1">
                {r.status_kehadiran === 'terjadwal' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(r, 'hadir')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold"
                      title="Tandai Hadir"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Hadir
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(r, 'tidak_hadir')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold"
                      title="Tandai Tidak Hadir"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Absen
                    </button>
                  </>
                )}
                {r.no_hp_ortu && (
                  <a
                    href={buildWaUrl(r)}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                    title="Kirim Info Jadwal Pengganti ke WA Ortu"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => openEdit(r)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-[#7C1248] hover:bg-pink-50"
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
        ]
      : []),
  ];

  return (
    <Layout title="Jadwal Pengganti Siswa">
      <PageHeader
        title="Jadwal Pengganti Siswa"
        subtitle={
          canManage
            ? 'Penentuan jadwal pengganti saat siswa berhalangan hadir dan update status kehadirannya untuk orang tua'
            : 'Pantau jadwal pengganti Ananda beserta status kehadirannya'
        }
        actions={
          canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#7C1248] hover:bg-[#640D39] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Buat Jadwal Pengganti
            </button>
          )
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
        searchPlaceholder="Cari nama siswa, kelas, guru, atau alasan..."
        filters={
          <div className="w-52">
            <AppSelect options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(val) => setStatusFilter(val)} />
          </div>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
        emptyTitle="Belum ada jadwal pengganti"
        emptyDescription="Jadwal pengganti yang ditetapkan guru akan muncul di sini dan langsung terlihat oleh orang tua."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Jadwal Pengganti • ${editing.nama_siswa}` : 'Tetapkan Jadwal Pengganti Siswa'}
        size="lg"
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
                placeholder="Cari nama siswa..."
                mapOption={(s) => ({
                  value: s.id,
                  label: `${s.nama_siswa} (${s.nama_kelas || 'Reguler'})`,
                  data: s,
                })}
                onChange={(val, s) => {
                  setSelectedSiswaLabel(s ? `${s.nama_siswa} (${s.nama_kelas || 'Reguler'})` : '');
                  setForm((f) => ({
                    ...f,
                    siswa_id: val || '',
                    kelas_id: s?.kelas_id || f.kelas_id,
                    ruangan: s?.ruangan || f.ruangan,
                  }));
                }}
              />
            </FormField>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Tanggal Asal (Tidak Masuk)" required>
              <AppDatePicker
                value={form.tanggal_asal}
                onChange={(val) => setForm((f) => ({ ...f, tanggal_asal: val }))}
                required
              />
            </FormField>
            <FormField label="Alasan Berhalangan">
              <input
                type="text"
                placeholder="Contoh: Sakit / Acara Keluarga hari Selasa"
                className={inputClass}
                value={form.alasan_tidak_masuk}
                onChange={(e) => setForm((f) => ({ ...f, alasan_tidak_masuk: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Tanggal Pengganti" required>
              <AppDatePicker
                value={form.tanggal_pengganti}
                onChange={(val) => setForm((f) => ({ ...f, tanggal_pengganti: val }))}
                required
              />
            </FormField>
            <FormField label="Jam Mulai" required>
              <input
                type="time"
                className={inputClass}
                value={form.jam_mulai}
                onChange={(e) => setForm((f) => ({ ...f, jam_mulai: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Jam Selesai" required>
              <input
                type="time"
                className={inputClass}
                value={form.jam_selesai}
                onChange={(e) => setForm((f) => ({ ...f, jam_selesai: e.target.value }))}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Ruangan (Opsional)">
              <input
                type="text"
                placeholder="Contoh: Ruang Ceria 1"
                className={inputClass}
                value={form.ruangan}
                onChange={(e) => setForm((f) => ({ ...f, ruangan: e.target.value }))}
              />
            </FormField>
            <FormField label="Status Kehadiran Pengganti" required>
              <AppSelect
                options={STATUS_PENGGANTI_OPTIONS}
                value={form.status_kehadiran}
                onChange={(val) => setForm((f) => ({ ...f, status_kehadiran: val }))}
              />
            </FormField>
          </div>

          <FormField label="Catatan untuk Orang Tua / Materi">
            <textarea
              rows={2}
              className={inputClass}
              value={form.catatan}
              onChange={(e) => setForm((f) => ({ ...f, catatan: e.target.value }))}
              placeholder="Contoh: Materi mengganti pertemuan hari Selasa..."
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7C1248] text-white text-sm font-semibold"
            >
              <CalendarClock className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Jadwal Pengganti'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
