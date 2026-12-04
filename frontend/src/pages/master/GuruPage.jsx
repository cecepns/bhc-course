import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { formatRupiah } from '@/utils/format';

const INITIAL_FORM = {
  nama: '',
  jabatan: 'Guru Pengajar',
  no_hp: '',
  alamat: '',
  skema_gaji: 'per_pertemuan',
  tarif_gaji: 35000,
  tanggal_gabung: new Date().toISOString().slice(0, 10),
  status: 'aktif',
  username: '',
  password: '',
};

export function GuruPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [skemaFilter, setSkemaFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.GURU.LIST, {
          page,
          limit,
          search: debouncedSearch,
          skema_gaji: skemaFilter,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, skemaFilter, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, skemaFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      nama: row.nama,
      jabatan: row.jabatan,
      no_hp: row.no_hp || '',
      alamat: row.alamat || '',
      skema_gaji: row.skema_gaji,
      tarif_gaji: row.tarif_gaji,
      tanggal_gabung: row.tanggal_gabung || '',
      status: row.status,
      username: row.username || '',
      password: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await requestPut(API_ENDPOINTS.GURU.DETAIL(editing.id), form);
        toast.success('Data guru diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.GURU.LIST, form);
        toast.success('Guru baru ditambahkan');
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
      title: 'Hapus Guru',
      message: `Hapus data ${row.nama}?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.GURU.DETAIL(row.id));
          toast.success('Data guru dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const columns = [
    {
      key: 'nama',
      label: 'Guru / Karyawan',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama}</p>
          <p className="text-xs text-slate-400 font-mono">
            {r.nip} {r.username ? `• @${r.username}` : ''}
          </p>
        </div>
      ),
    },
    { key: 'jabatan', label: 'Jabatan' },
    { key: 'no_hp', label: 'No. HP / WA' },
    {
      key: 'skema_gaji',
      label: 'Skema & Tarif Gaji',
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge status={r.skema_gaji} />
          <p className="text-xs font-bold text-slate-800 tabular-nums">
            {formatRupiah(r.tarif_gaji)} / {r.skema_gaji === 'harian' ? 'hari' : 'pertemuan'}
          </p>
        </div>
      ),
    },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#EA580C] hover:bg-amber-50"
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
    <Layout title="Karyawan & Guru">
      <PageHeader
        title="Data Karyawan & Guru"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Tambah Guru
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
        searchPlaceholder="Cari nama, NIP, jabatan..."
        filters={
          <div className="w-44">
            <AppSelect
              value={skemaFilter}
              onChange={(val) => setSkemaFilter(val)}
              options={[
                { value: '', label: 'Semua Skema Gaji' },
                { value: 'harian', label: 'Harian' },
                { value: 'per_pertemuan', label: 'Per Pertemuan' },
              ]}
            />
          </div>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Data Guru' : 'Tambah Guru Baru'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Nama Lengkap" required>
            <input
              type="text"
              className={inputClass}
              value={form.nama}
              onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Jabatan" required>
              <input
                type="text"
                className={inputClass}
                value={form.jabatan}
                onChange={(e) => setForm((f) => ({ ...f, jabatan: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="No. HP / WA">
              <input
                type="text"
                className={inputClass}
                value={form.no_hp}
                onChange={(e) => setForm((f) => ({ ...f, no_hp: e.target.value }))}
              />
            </FormField>
            <FormField label="Skema Perhitungan Gaji" required>
              <AppSelect
                value={form.skema_gaji}
                onChange={(val) => setForm((f) => ({ ...f, skema_gaji: val }))}
                options={[
                  { value: 'per_pertemuan', label: 'Per Pertemuan' },
                  { value: 'harian', label: 'Harian' },
                ]}
              />
            </FormField>
            <FormField label={form.skema_gaji === 'harian' ? 'Tarif per Hari (Rp)' : 'Tarif per Pertemuan (Rp)'} required>
              <input
                type="number"
                className={inputClass}
                value={form.tarif_gaji}
                onChange={(e) => setForm((f) => ({ ...f, tarif_gaji: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Tanggal Gabung">
              <AppDatePicker
                value={form.tanggal_gabung}
                onChange={(val) => setForm((f) => ({ ...f, tanggal_gabung: val }))}
              />
            </FormField>
            <FormField label="Status">
              <AppSelect
                value={form.status}
                onChange={(val) => setForm((f) => ({ ...f, status: val }))}
                options={[
                  { value: 'aktif', label: 'Aktif' },
                  { value: 'nonaktif', label: 'Nonaktif' },
                ]}
              />
            </FormField>
          </div>

          {!editing && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <FormField label="Buat Username Login (Opsional)">
                <input
                  type="text"
                  placeholder="cth: guru_nadya"
                  className={inputClass}
                  value={form.username}
                  onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                />
              </FormField>
              <FormField label="Password Awal">
                <input
                  type="password"
                  placeholder="Default: guru123"
                  className={inputClass}
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                />
              </FormField>
            </div>
          )}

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
              className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
