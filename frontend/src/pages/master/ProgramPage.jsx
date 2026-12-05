import { Link } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, BookMarked, Tags } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { useJenjangMapel } from '@/hooks/useJenjangMapel';
import { useKategoriProgram } from '@/hooks/useKategoriProgram';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { formatRupiah } from '@/utils/format';

const INITIAL_FORM = {
  kode: '',
  nama_program: '',
  kategori: 'baca',
  jenjang: 'TK-SD',
  kapasitas_default: 5,
  biaya_daftar: 150000,
  biaya_spp: 225000,
  deskripsi: '',
  status: 'aktif',
};

export function ProgramPage() {
  const { jenjangMapelOptions, jenjangMapelFilterOptions } = useJenjangMapel();
  const { kategoriOptions, kategoriFilterOptions, getKapasitasDefault, getKategoriLabel } = useKategoriProgram();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [jenjangFilter, setJenjangFilter] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.PROGRAM.LIST, {
          page,
          limit,
          search: debouncedSearch,
          jenjang: jenjangFilter,
          kategori: kategoriFilter,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, jenjangFilter, kategoriFilter, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, jenjangFilter, kategoriFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      kode: row.kode,
      nama_program: row.nama_program,
      kategori: row.kategori,
      jenjang: row.jenjang || 'TK-SD',
      kapasitas_default: row.kapasitas_default,
      biaya_daftar: row.biaya_daftar,
      biaya_spp: row.biaya_spp,
      deskripsi: row.deskripsi || '',
      status: row.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await requestPut(API_ENDPOINTS.PROGRAM.DETAIL(editing.id), form);
        toast.success('Program diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.PROGRAM.LIST, form);
        toast.success('Program ditambahkan');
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
      title: 'Hapus Program',
      message: `Hapus program ${row.nama_program}?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.PROGRAM.DETAIL(row.id));
          toast.success('Program dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const columns = [
    {
      key: 'nama_program',
      label: 'Program Belajar',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_program}</p>
          <p className="text-xs text-slate-400 font-mono">{r.kode}</p>
        </div>
      ),
    },
    { key: 'kategori', label: 'Kategori', render: (r) => <StatusBadge status={r.kategori} label={getKategoriLabel(r.kategori)} /> },
    {
      key: 'jenjang',
      label: 'Jenjang / Mapel',
      render: (r) => (
        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
          {r.jenjang || 'TK-SD'}
        </span>
      ),
    },
    {
      key: 'kapasitas_default',
      label: 'Maks Siswa/Kelas',
      render: (r) => <span className="font-semibold tabular-nums">{r.kapasitas_default} siswa</span>,
    },
    {
      key: 'biaya_daftar',
      label: 'Biaya Daftar',
      render: (r) => <span className="tabular-nums">{formatRupiah(r.biaya_daftar)}</span>,
    },
    {
      key: 'biaya_spp',
      label: 'SPP / Bulan',
      render: (r) => <span className="font-bold text-[#EA580C] tabular-nums">{formatRupiah(r.biaya_spp)}</span>,
    },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button type="button" onClick={() => openEdit(r)} className="p-1.5 rounded-lg text-slate-500 hover:text-[#EA580C] hover:bg-amber-50">
            <Pencil className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => handleDelete(r)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <Layout title="Program & Master Biaya">
      <PageHeader
        title="Program & Master Biaya"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/master/kategori"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold"
            >
              <Tags className="w-4 h-4 text-[#EA580C]" />
              Kelola Kategori
            </Link>
            <Link
              to="/master/jenjang-mapel"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold"
            >
              <BookMarked className="w-4 h-4 text-[#EA580C]" />
              Kelola Jenjang &amp; Mapel
            </Link>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Tambah Program
            </button>
          </div>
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
        searchPlaceholder="Cari kode atau nama program..."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48">
              <AppSelect options={kategoriFilterOptions} value={kategoriFilter} onChange={(val) => setKategoriFilter(val)} />
            </div>
            <div className="w-48">
              <AppSelect options={jenjangMapelFilterOptions} value={jenjangFilter} onChange={(val) => setJenjangFilter(val)} />
            </div>
          </div>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Program' : 'Tambah Program'} size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Kode Program" required>
              <input
                type="text"
                className={inputClass}
                value={form.kode}
                onChange={(e) => setForm((f) => ({ ...f, kode: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Kategori" required>
              <AppSelect
                value={form.kategori}
                onChange={(val) =>
                  setForm((f) => ({
                    ...f,
                    kategori: val,
                    kapasitas_default: getKapasitasDefault(val),
                  }))
                }
                options={kategoriOptions}
              />
            </FormField>
          </div>
            <FormField label="Nama Program" required>
              <input
                type="text"
                className={inputClass}
                value={form.nama_program}
                onChange={(e) => setForm((f) => ({ ...f, nama_program: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Jenjang / Mata Pelajaran" required>
              <AppSelect
                options={jenjangMapelOptions}
                value={form.jenjang}
                onChange={(val) => setForm((f) => ({ ...f, jenjang: val }))}
              />
            </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Kapasitas Default">
              <input
                type="number"
                className={inputClass}
                value={form.kapasitas_default}
                onChange={(e) => setForm((f) => ({ ...f, kapasitas_default: e.target.value }))}
              />
            </FormField>
            <FormField label="Biaya Daftar (Rp)">
              <input
                type="number"
                className={inputClass}
                value={form.biaya_daftar}
                onChange={(e) => setForm((f) => ({ ...f, biaya_daftar: e.target.value }))}
              />
            </FormField>
            <FormField label="Biaya SPP (Rp)" required>
              <input
                type="number"
                className={inputClass}
                value={form.biaya_spp}
                onChange={(e) => setForm((f) => ({ ...f, biaya_spp: e.target.value }))}
                required
              />
            </FormField>
          </div>
          <FormField label="Deskripsi">
            <textarea
              rows={2}
              className={inputClass}
              value={form.deskripsi}
              onChange={(e) => setForm((f) => ({ ...f, deskripsi: e.target.value }))}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
