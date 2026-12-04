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
  tipe: 'jenjang',
  urutan: 1,
  deskripsi: '',
  status: 'aktif',
};

const TIPE_OPTIONS = [
  { value: 'jenjang', label: 'Jenjang Pendidikan' },
  { value: 'mapel', label: 'Mata Pelajaran (Mapel)' },
];

const TIPE_FILTER_OPTIONS = [
  { value: '', label: 'Semua Tipe' },
  ...TIPE_OPTIONS,
];

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'aktif', label: 'Aktif' },
  { value: 'nonaktif', label: 'Nonaktif' },
];

export function JenjangMapelPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [tipeFilter, setTipeFilter] = useState('');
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
        const res = await requestGet(API_ENDPOINTS.JENJANG_MAPEL.LIST, {
          page,
          limit,
          search: debouncedSearch,
          tipe: tipeFilter,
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
    [debouncedSearch, tipeFilter, statusFilter, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, tipeFilter, statusFilter]);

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
      tipe: row.tipe || 'jenjang',
      urutan: row.urutan || 1,
      deskripsi: row.deskripsi || '',
      status: row.status || 'aktif',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nama.trim()) {
      toast.error('Nama jenjang / mapel wajib diisi');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        nama: form.nama.trim(),
        urutan: Math.max(1, Number(form.urutan) || 1),
      };
      if (editing) {
        await requestPut(API_ENDPOINTS.JENJANG_MAPEL.DETAIL(editing.id), payload);
        toast.success('Jenjang / Mapel diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.JENJANG_MAPEL.LIST, payload);
        toast.success('Jenjang / Mapel ditambahkan');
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
      title: 'Hapus Jenjang / Mapel',
      message: `Hapus "${row.nama}" dari daftar master?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.JENJANG_MAPEL.DETAIL(row.id));
          toast.success('Jenjang / Mapel dihapus');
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
      label: 'Nama Jenjang / Mapel',
      render: (r) => <span className="font-semibold text-slate-900">{r.nama}</span>,
    },
    {
      key: 'tipe',
      label: 'Tipe',
      render: (r) => <StatusBadge status={r.tipe} />,
    },
    {
      key: 'deskripsi',
      label: 'Keterangan',
      render: (r) => <span className="text-slate-600 text-xs">{r.deskripsi || '-'}</span>,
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
    <Layout title="Master Jenjang & Mapel">
      <PageHeader
        title="Master Data Jenjang & Mapel"
        subtitle="Tambah, edit, atau hapus daftar jenjang & mata pelajaran yang muncul di Program, Paket SPP, dan Bank Soal"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Tambah Jenjang / Mapel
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
        searchPlaceholder="Cari nama jenjang atau mapel..."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <AppSelect options={TIPE_FILTER_OPTIONS} value={tipeFilter} onChange={setTipeFilter} isSearchable={false} />
            </div>
            <div className="w-36">
              <AppSelect options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={setStatusFilter} isSearchable={false} />
            </div>
          </div>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Jenjang / Mapel' : 'Tambah Jenjang / Mapel'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Nama Jenjang / Mata Pelajaran" required>
            <input
              type="text"
              className={inputClass}
              value={form.nama}
              onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
              placeholder="Contoh: PAUD, SD Kelas 1-3, Bahasa Arab, Fisika"
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Tipe Kategori" required>
              <AppSelect
                options={TIPE_OPTIONS}
                value={form.tipe}
                onChange={(val) => setForm((f) => ({ ...f, tipe: val }))}
                isSearchable={false}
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

          <FormField label="Deskripsi / Keterangan">
            <input
              type="text"
              className={inputClass}
              value={form.deskripsi}
              onChange={(e) => setForm((f) => ({ ...f, deskripsi: e.target.value }))}
              placeholder="Keterangan singkat (opsional)"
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
