import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Award, Image as ImageIcon, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect, AsyncApiSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { formatTanggal, getAssetUrl } from '@/utils/format';

const TINGKAT_OPTIONS = [
  { value: 'Internal Bimbel', label: 'Internal Bimbel' },
  { value: 'Sekolah', label: 'Tingkat Sekolah' },
  { value: 'Kecamatan', label: 'Tingkat Kecamatan' },
  { value: 'Kabupaten/Kota', label: 'Tingkat Kabupaten / Kota' },
  { value: 'Provinsi', label: 'Tingkat Provinsi' },
  { value: 'Nasional', label: 'Tingkat Nasional' },
];

const TINGKAT_FILTER_OPTIONS = [{ value: '', label: 'Semua Tingkat' }, ...TINGKAT_OPTIONS];

const INITIAL_FORM = {
  siswa_id: '',
  nama_siswa: '',
  program_jenjang: '',
  judul_prestasi: '',
  tingkat: 'Sekolah',
  tanggal: new Date().toISOString().slice(0, 10),
  keterangan: '',
};

export function PrestasiPage() {
  const { user } = useAuth();
  const canEdit = ['owner', 'admin', 'guru'].includes(user?.role);

  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [tingkatFilter, setTingkatFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [previewRow, setPreviewRow] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [selectedSiswaLabel, setSelectedSiswaLabel] = useState('');
  const [fotoFile, setFotoFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.PRESTASI.LIST, {
          page,
          limit,
          search: debouncedSearch,
          tingkat: tingkatFilter,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, tingkatFilter, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, tingkatFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setSelectedSiswaLabel('');
    setFotoFile(null);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      siswa_id: row.siswa_id || '',
      nama_siswa: row.nama_siswa || '',
      program_jenjang: row.program_jenjang || '',
      judul_prestasi: row.judul_prestasi || '',
      tingkat: row.tingkat || 'Sekolah',
      tanggal: String(row.tanggal || '').slice(0, 10),
      keterangan: row.keterangan || '',
    });
    setSelectedSiswaLabel(row.siswa_id ? row.nama_siswa : '');
    setFotoFile(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([k, v]) => payload.append(k, v ?? ''));
      if (fotoFile) payload.append('foto', fotoFile);

      if (editing) {
        await requestPut(API_ENDPOINTS.PRESTASI.DETAIL(editing.id), payload);
        toast.success('Prestasi siswa diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.PRESTASI.LIST, payload);
        toast.success('Prestasi siswa ditambahkan');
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
      title: 'Hapus Prestasi',
      message: `Hapus catatan prestasi "${row.judul_prestasi}" milik ${row.nama_siswa}?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.PRESTASI.DETAIL(row.id));
          toast.success('Data prestasi dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const columns = [
    {
      key: 'nama_siswa',
      label: 'Siswa & Program',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0 overflow-hidden">
            {r.foto ? (
              <img src={getAssetUrl(r.foto)} alt={r.nama_siswa} className="w-full h-full object-cover" />
            ) : (
              <Award className="w-5 h-5" />
            )}
          </div>
          <div>
            <p className="font-semibold text-slate-900">{r.nama_siswa}</p>
            <p className="text-xs text-slate-500">{r.program_jenjang}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'judul_prestasi',
      label: 'Prestasi / Pencapaian',
      render: (r) => (
        <div className="max-w-md">
          <p className="font-semibold text-[#7C1248]">{r.judul_prestasi}</p>
          {r.keterangan && <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{r.keterangan}</p>}
        </div>
      ),
    },
    {
      key: 'tingkat',
      label: 'Tingkat',
      render: (r) => (
        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          {r.tingkat}
        </span>
      ),
    },
    {
      key: 'tanggal',
      label: 'Tanggal',
      render: (r) => <span className="text-xs text-slate-600 whitespace-nowrap">{formatTanggal(r.tanggal)}</span>,
    },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          {r.foto && (
            <button
              type="button"
              onClick={() => setPreviewRow(r)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-[#7C1248] hover:bg-pink-50"
              title="Lihat Foto Piagam"
            >
              <ImageIcon className="w-4 h-4" />
            </button>
          )}
          {canEdit && (
            <>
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
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <Layout title="Prestasi Siswa">
      <PageHeader
        title="Prestasi Siswa"
        subtitle="Dokumentasi pencapaian akademik dan lomba siswa Rumah Belajar Anak Hebat"
        actions={
          canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#7C1248] hover:bg-[#640D39] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Catat Prestasi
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
        searchPlaceholder="Cari nama siswa, prestasi, atau program..."
        filters={
          <div className="w-48">
            <AppSelect
              options={TINGKAT_FILTER_OPTIONS}
              value={tingkatFilter}
              onChange={(val) => setTingkatFilter(val)}
            />
          </div>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
        emptyTitle="Belum ada data prestasi"
        emptyDescription="Prestasi siswa dapat dicatat oleh guru, admin, atau owner."
      />

      <Modal
        open={Boolean(previewRow)}
        onClose={() => setPreviewRow(null)}
        title={`Foto Prestasi • ${previewRow?.nama_siswa || ''}`}
        size="md"
      >
        {previewRow?.foto && (
          <div className="space-y-3">
            <img
              src={getAssetUrl(previewRow.foto)}
              alt={previewRow.judul_prestasi}
              className="w-full max-h-[65vh] object-contain rounded-xl border border-slate-200 bg-slate-50"
            />
            <p className="text-sm font-bold text-slate-900">{previewRow.judul_prestasi}</p>
            {previewRow.keterangan && <p className="text-xs text-slate-600">{previewRow.keterangan}</p>}
          </div>
        )}
      </Modal>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Prestasi Siswa' : 'Catat Prestasi Siswa'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Pilih Siswa Terdaftar (Opsional)">
            <AsyncApiSelect
              endpoint={API_ENDPOINTS.SISWA.LIST}
              value={form.siswa_id}
              selectedLabel={selectedSiswaLabel}
              placeholder="Cari nama siswa di database..."
              mapOption={(s) => ({
                value: s.id,
                label: `${s.nama_siswa} (${s.nama_program || 'Siswa'})`,
                data: s,
              })}
              onChange={(val, s) => {
                setSelectedSiswaLabel(s ? `${s.nama_siswa} (${s.nama_program || 'Siswa'})` : '');
                setForm((f) => ({
                  ...f,
                  siswa_id: val || '',
                  nama_siswa: s ? s.nama_siswa : f.nama_siswa,
                  program_jenjang: s ? s.nama_program || f.program_jenjang : f.program_jenjang,
                }));
              }}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Nama Siswa" required>
              <input
                type="text"
                className={inputClass}
                value={form.nama_siswa}
                onChange={(e) => setForm((f) => ({ ...f, nama_siswa: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Program / Jenjang" required>
              <input
                type="text"
                placeholder="Contoh: Baca Tulis AHE / Bimbel SD"
                className={inputClass}
                value={form.program_jenjang}
                onChange={(e) => setForm((f) => ({ ...f, program_jenjang: e.target.value }))}
                required
              />
            </FormField>
          </div>

          <FormField label="Judul Prestasi / Kejuaraan" required>
            <input
              type="text"
              placeholder="Contoh: Juara 1 Olimpiade Matematika"
              className={inputClass}
              value={form.judul_prestasi}
              onChange={(e) => setForm((f) => ({ ...f, judul_prestasi: e.target.value }))}
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Tingkat" required>
              <AppSelect
                options={TINGKAT_OPTIONS}
                value={form.tingkat}
                onChange={(val) => setForm((f) => ({ ...f, tingkat: val }))}
              />
            </FormField>
            <FormField label="Tanggal" required>
              <AppDatePicker
                value={form.tanggal}
                onChange={(val) => setForm((f) => ({ ...f, tanggal: val }))}
                required
              />
            </FormField>
          </div>

          <FormField label="Keterangan Tambahan">
            <textarea
              rows={2}
              className={inputClass}
              value={form.keterangan}
              onChange={(e) => setForm((f) => ({ ...f, keterangan: e.target.value }))}
            />
          </FormField>

          <FormField label="Foto Piagam / Dokumentasi (Opsional)">
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-semibold text-slate-600">
              <Upload className="w-4 h-4 text-[#7C1248]" />
              <span>{fotoFile ? fotoFile.name : 'Pilih foto piala / piagam...'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setFotoFile(e.target.files?.[0] || null)}
              />
            </label>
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
              className="px-4 py-2 rounded-xl bg-[#7C1248] text-white text-sm font-semibold"
            >
              {saving ? 'Menyimpan...' : 'Simpan Prestasi'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
