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
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';

const INITIAL_FORM = {
  nama: '',
  kode: '',
  kapasitas_default: 5,
  urutan: 1,
  deskripsi: '',
  status: 'aktif',
};

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'aktif', label: 'Aktif' },
  { value: 'nonaktif', label: 'Nonaktif' },
];

export function KategoriPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.KATEGORI_PROGRAM.LIST, {
          page,
          limit,
          search: debouncedSearch,
          status: statusFilter,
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
    fetchList(1, pagination.limit);
  }, [debouncedSearch, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...INITIAL_FORM,
      urutan: (pagination?.total || rows.length) + 1,
    });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      nama: row.nama,
      kode: row.kode,
      kapasitas_default: row.kapasitas_default || 5,
      urutan: row.urutan || 1,
      deskripsi: row.deskripsi || '',
      status: row.status || 'aktif',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nama.trim()) {
      toast.error('Nama kategori wajib diisi');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        nama: form.nama.trim(),
        kode: form.kode.trim(),
        kapasitas_default: Math.max(1, Number(form.kapasitas_default) || 5),
        urutan: Math.max(1, Number(form.urutan) || 1),
      };
      if (editing) {
        await requestPut(API_ENDPOINTS.KATEGORI_PROGRAM.DETAIL(editing.id), payload);
        toast.success('Kategori diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.KATEGORI_PROGRAM.LIST, payload);
        toast.success('Kategori ditambahkan');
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
      title: 'Hapus Kategori',
      message: `Hapus kategori "${row.nama}"?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.KATEGORI_PROGRAM.DETAIL(row.id));
          toast.success('Kategori dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const columns = [
    {
      key: 'urutan',
      label: 'Urutan',
      render: (r) => <span className="font-mono text-xs font-bold text-slate-500">#{r.urutan}</span>,
    },
    {
      key: 'nama',
      label: 'Nama Kategori',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama}</p>
          <p className="text-xs text-slate-400 font-mono">{r.kode}</p>
        </div>
      ),
    },
    {
      key: 'kapasitas_default',
      label: 'Kapasitas Default',
      render: (r) => <span className="font-semibold tabular-nums">Maks {r.kapasitas_default} siswa</span>,
    },
    {
      key: 'deskripsi',
      label: 'Keterangan',
      render: (r) => <span className="text-xs text-slate-600">{r.deskripsi || '-'}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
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
            onClick={() => openEdit(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#EA580C] hover:bg-amber-50"
            title="Edit"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleDelete(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
            title="Hapus"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <Layout title="Master Kategori Program">
      <PageHeader
        title="Master Data Kategori Program & Kelas"
        subtitle="Tambah, edit, atau hapus kategori beserta kapasitas default per kelas (muncul di Program & Data Kelas)"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Tambah Kategori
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
        searchPlaceholder="Cari nama atau kode kategori..."
        filters={
          <div className="w-40">
            <AppSelect options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={setStatusFilter} isSearchable={false} />
          </div>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Kategori Program' : 'Tambah Kategori Program'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Nama Kategori" required>
              <input
                type="text"
                className={inputClass}
                value={form.nama}
                onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                placeholder="Contoh: Kelas Privat, English Club"
                required
              />
            </FormField>
            <FormField label="Kode Kategori (Opsional)">
              <input
                type="text"
                className={inputClass}
                value={form.kode}
                onChange={(e) => setForm((f) => ({ ...f, kode: e.target.value }))}
                placeholder="Otomatis dari nama jika kosong"
              />
            </FormField>
            <FormField label="Kapasitas Default (Siswa/Kelas)" required>
              <input
                type="number"
                min="1"
                className={inputClass}
                value={form.kapasitas_default}
                onChange={(e) => setForm((f) => ({ ...f, kapasitas_default: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Urutan Tampil">
              <input
                type="number"
                min="1"
                className={inputClass}
                value={form.urutan}
                onChange={(e) => setForm((f) => ({ ...f, urutan: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField label="Keterangan">
            <input
              type="text"
              className={inputClass}
              value={form.deskripsi}
              onChange={(e) => setForm((f) => ({ ...f, deskripsi: e.target.value }))}
              placeholder="Deskripsi singkat kategori (opsional)"
            />
          </FormField>

          {editing && (
            <FormField label="Status">
              <AppSelect
                options={[
                  { value: 'aktif', label: 'Aktif (Tampil di pilihan)' },
                  { value: 'nonaktif', label: 'Nonaktif (Disembunyikan dari pilihan baru)' },
                ]}
                value={form.status}
                onChange={(val) => setForm((f) => ({ ...f, status: val }))}
                isSearchable={false}
              />
            </FormField>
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
              className="px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
