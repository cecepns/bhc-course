import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { MessageSquareHeart, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { formatTanggal } from '@/utils/format';

const SUMBER_OPTIONS = [
  { value: 'Reguler', label: 'Siswa Reguler' },
  { value: 'Trial Class', label: 'Trial Class' },
];

const SUMBER_FILTER_OPTIONS = [{ value: '', label: 'Semua Sumber' }, ...SUMBER_OPTIONS];

const RATING_OPTIONS = [5, 4, 3, 2, 1].map((n) => ({
  value: n,
  label: `${'★'.repeat(n)} (${n}/5)`,
}));

const STATUS_TAMPIL_OPTIONS = [
  { value: 'aktif', label: 'Tampilkan (Aktif)' },
  { value: 'arsip', label: 'Arsip' },
];

function RatingStars({ value }) {
  const n = Number(value || 5);
  return (
    <div className="inline-flex items-center gap-0.5 text-amber-500">
      {[1, 2, 3, 4, 5].map((idx) => (
        <Star key={idx} className={`w-3.5 h-3.5 ${idx <= n ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`} />
      ))}
    </div>
  );
}

export function TestimoniPage() {
  const { user } = useAuth();
  const isStaff = ['owner', 'admin', 'guru'].includes(user?.role);

  const makeInitialForm = () => ({
    nama_ortu: user?.role === 'ortu' ? user.nama : '',
    nama_siswa: '',
    program_jenjang: '',
    sumber: 'Reguler',
    rating: 5,
    isi_testimoni: '',
    tanggal: new Date().toISOString().slice(0, 10),
    status_tampil: 'aktif',
  });

  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [sumberFilter, setSumberFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(makeInitialForm);
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.TESTIMONI.LIST, {
          page,
          limit,
          search: debouncedSearch,
          sumber: sumberFilter,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, sumberFilter, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, sumberFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(makeInitialForm());
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      nama_ortu: row.nama_ortu || '',
      nama_siswa: row.nama_siswa || '',
      program_jenjang: row.program_jenjang || '',
      sumber: row.sumber || 'Reguler',
      rating: Number(row.rating || 5),
      isi_testimoni: row.isi_testimoni || '',
      tanggal: String(row.tanggal || '').slice(0, 10),
      status_tampil: row.status_tampil || 'aktif',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await requestPut(API_ENDPOINTS.TESTIMONI.DETAIL(editing.id), form);
        toast.success('Testimoni diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.TESTIMONI.LIST, form);
        toast.success('Terima kasih! Testimoni berhasil disimpan');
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
      title: 'Hapus Testimoni',
      message: `Hapus testimoni dari ${row.nama_ortu}?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.TESTIMONI.DETAIL(row.id));
          toast.success('Testimoni dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const columns = [
    {
      key: 'nama_ortu',
      label: 'Orang Tua & Siswa',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_ortu}</p>
          <p className="text-xs text-slate-500">
            Wali dari <span className="font-semibold text-slate-700">{r.nama_siswa}</span>
            {r.program_jenjang ? ` • ${r.program_jenjang}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'isi_testimoni',
      label: 'Ulasan & Kesan Orang Tua',
      render: (r) => (
        <div className="max-w-lg space-y-1">
          <div className="flex items-center gap-2">
            <RatingStars value={r.rating} />
            <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-pink-50 text-[#7C1248] border border-pink-100">
              {r.sumber}
            </span>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">“{r.isi_testimoni}”</p>
        </div>
      ),
    },
    {
      key: 'tanggal',
      label: 'Tanggal',
      render: (r) => <span className="text-xs text-slate-500 whitespace-nowrap">{formatTanggal(r.tanggal)}</span>,
    },
    ...(isStaff
      ? [
          { key: 'status_tampil', label: 'Status', render: (r) => <StatusBadge status={r.status_tampil} /> },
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
    <Layout title="Testimoni Orang Tua">
      <PageHeader
        title="Testimoni Orang Tua"
        subtitle="Kesan, pesan, dan evaluasi orang tua siswa reguler maupun peserta Trial Class"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#7C1248] hover:bg-[#640D39] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            {user?.role === 'ortu' ? 'Kirim Testimoni' : 'Tambah Testimoni'}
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
        searchPlaceholder="Cari nama ortu, siswa, atau ulasan..."
        filters={
          <div className="w-44">
            <AppSelect
              options={SUMBER_FILTER_OPTIONS}
              value={sumberFilter}
              onChange={(val) => setSumberFilter(val)}
            />
          </div>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
        emptyTitle="Belum ada testimoni"
        emptyDescription="Klik tombol tambah untuk mencatat kesan dan pesan dari orang tua siswa."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Testimoni Orang Tua' : 'Tambah Testimoni Orang Tua'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Nama Orang Tua" required>
              <input
                type="text"
                className={inputClass}
                value={form.nama_ortu}
                onChange={(e) => setForm((f) => ({ ...f, nama_ortu: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Nama Siswa" required>
              <input
                type="text"
                className={inputClass}
                value={form.nama_siswa}
                onChange={(e) => setForm((f) => ({ ...f, nama_siswa: e.target.value }))}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Program / Jenjang">
              <input
                type="text"
                placeholder="Contoh: Baca Tulis AHE / Bimbel SMP"
                className={inputClass}
                value={form.program_jenjang}
                onChange={(e) => setForm((f) => ({ ...f, program_jenjang: e.target.value }))}
              />
            </FormField>
            <FormField label="Sumber Program">
              <AppSelect
                options={SUMBER_OPTIONS}
                value={form.sumber}
                onChange={(val) => setForm((f) => ({ ...f, sumber: val }))}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Penilaian (Bintang)">
              <AppSelect
                options={RATING_OPTIONS}
                value={form.rating}
                onChange={(val) => setForm((f) => ({ ...f, rating: val }))}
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

          {isStaff && editing && (
            <FormField label="Status Tampil">
              <AppSelect
                options={STATUS_TAMPIL_OPTIONS}
                value={form.status_tampil}
                onChange={(val) => setForm((f) => ({ ...f, status_tampil: val }))}
              />
            </FormField>
          )}

          <FormField label="Isi Testimoni Orang Tua" required>
            <textarea
              rows={4}
              className={inputClass}
              value={form.isi_testimoni}
              onChange={(e) => setForm((f) => ({ ...f, isi_testimoni: e.target.value }))}
              placeholder="Tuliskan pengalaman belajar Ananda di Rumah Belajar Anak Hebat..."
              required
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
              <MessageSquareHeart className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Testimoni'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
