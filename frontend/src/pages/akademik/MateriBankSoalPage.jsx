import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BookOpen, CheckCircle2, Download, Eye, FileText, Pencil, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { useJenjangMapel } from '@/hooks/useJenjangMapel';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { formatTanggal, getAssetUrl } from '@/utils/format';

const JENIS_OPTIONS = [
  { value: 'Materi Ajar', label: 'Materi Ajar' },
  { value: 'Bank Soal', label: 'Bank Soal' },
  { value: 'Modul Latihan', label: 'Modul Latihan' },
];

const JENIS_FILTER_OPTIONS = [{ value: '', label: 'Semua Jenis' }, ...JENIS_OPTIONS];

const KESULITAN_OPTIONS = [
  { value: 'Dasar', label: 'Dasar' },
  { value: 'Menengah', label: 'Menengah' },
  { value: 'Lanjut', label: 'Lanjut' },
];

const REVIEW_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Semua Status Cek' },
  { value: 'menunggu_review', label: 'Menunggu Cek Admin' },
  { value: 'disetujui', label: 'Disetujui' },
  { value: 'revisi', label: 'Perlu Revisi' },
];

const REVIEW_DECISION_OPTIONS = [
  { value: 'disetujui', label: 'Disetujui (Siap Pakai)' },
  { value: 'revisi', label: 'Perlu Revisi' },
  { value: 'menunggu_review', label: 'Menunggu Cek Admin' },
];

const INITIAL_FORM = {
  judul: '',
  jenis: 'Materi Ajar',
  jenjang: 'SD',
  mata_pelajaran: '',
  tingkat_kesulitan: 'Dasar',
  deskripsi: '',
  konten_ringkas: '',
};

export function MateriBankSoalPage() {
  const { user } = useAuth();
  const { jenjangMapelOptions, jenjangMapelFilterOptions, mapelOnlyOptions } = useJenjangMapel();
  const isReviewer = ['owner', 'admin'].includes(user?.role);

  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [jenisFilter, setJenisFilter] = useState('');
  const [jenjangFilter, setJenjangFilter] = useState('');
  const [reviewFilter, setReviewFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [detailRow, setDetailRow] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewForm, setReviewForm] = useState({ status_review: 'disetujui', catatan_admin: '' });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [uploadFile, setUploadFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.MATERI_SOAL.LIST, {
          page,
          limit,
          search: debouncedSearch,
          jenis: jenisFilter,
          jenjang: jenjangFilter,
          status_review: reviewFilter,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, jenisFilter, jenjangFilter, reviewFilter, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, jenisFilter, jenjangFilter, reviewFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setUploadFile(null);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      judul: row.judul || '',
      jenis: row.jenis || 'Materi Ajar',
      jenjang: row.jenjang || 'SD',
      mata_pelajaran: row.mata_pelajaran || '',
      tingkat_kesulitan: row.tingkat_kesulitan || 'Dasar',
      deskripsi: row.deskripsi || '',
      konten_ringkas: row.konten_ringkas || '',
    });
    setUploadFile(null);
    setModalOpen(true);
  };

  const openReviewModal = (row) => {
    setReviewModal(row);
    setReviewForm({
      status_review: row.status_review === 'menunggu_review' ? 'disetujui' : row.status_review,
      catatan_admin: row.catatan_admin || '',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([k, v]) => payload.append(k, v ?? ''));
      if (uploadFile) payload.append('file', uploadFile);

      if (editing) {
        await requestPut(API_ENDPOINTS.MATERI_SOAL.DETAIL(editing.id), payload);
        toast.success(
          user?.role === 'guru'
            ? 'Materi diperbarui dan dikirim ulang untuk dicek admin'
            : 'Materi / Bank Soal diperbarui'
        );
      } else {
        await requestPost(API_ENDPOINTS.MATERI_SOAL.LIST, payload);
        toast.success(
          user?.role === 'guru'
            ? 'Materi tersimpan, menunggu pengecekan admin'
            : 'Materi / Bank Soal ditambahkan'
        );
      }
      setModalOpen(false);
      fetchList(pagination.page, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    setSaving(true);
    try {
      await requestPut(API_ENDPOINTS.MATERI_SOAL.REVIEW(reviewModal.id), reviewForm);
      toast.success('Hasil pengecekan admin disimpan');
      setReviewModal(null);
      fetchList(pagination.page, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (row) => {
    confirmToast({
      title: 'Hapus Materi / Bank Soal',
      message: `Hapus "${row.judul}"?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.MATERI_SOAL.DETAIL(row.id));
          toast.success('Materi / Bank Soal dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const canModifyRow = (row) => {
    if (isReviewer) return true;
    return !row.guru_id || (user?.guru_id && Number(row.guru_id) === Number(user.guru_id));
  };

  const columns = [
    {
      key: 'judul',
      label: 'Judul Materi / Bank Soal',
      render: (r) => (
        <div className="max-w-md">
          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
            <span className="px-2 py-0.5 rounded-md bg-amber-50 text-[#EA580C] text-[11px] font-bold">
              {r.jenis}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
              {r.jenjang}
            </span>
            <span className="text-[11px] text-slate-500 font-medium">• {r.tingkat_kesulitan}</span>
          </div>
          <p className="font-semibold text-slate-900">{r.judul}</p>
          <p className="text-xs text-slate-500">
            Mapel: <span className="font-medium text-slate-700">{r.mata_pelajaran}</span> • Pembuat: {r.pembuat_nama}
          </p>
        </div>
      ),
    },
    {
      key: 'file_url',
      label: 'File',
      render: (r) =>
        r.file_url ? (
          <a
            href={getAssetUrl(r.file_url)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] hover:underline"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh
          </a>
        ) : (
          <span className="text-xs text-slate-400">-</span>
        ),
    },
    {
      key: 'status_review',
      label: 'Cek Admin / Owner',
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge status={r.status_review} />
          {r.direview_oleh && (
            <p className="text-[11px] text-slate-400">Dicek: {r.direview_oleh}</p>
          )}
        </div>
      ),
    },
    {
      key: 'created_at',
      label: 'Dibuat',
      render: (r) => <span className="text-xs text-slate-500 whitespace-nowrap">{formatTanggal(r.created_at)}</span>,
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
            onClick={() => setDetailRow(r)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
          >
            <Eye className="w-3.5 h-3.5" />
            Detail
          </button>
          {isReviewer && (
            <button
              type="button"
              onClick={() => openReviewModal(r)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-[#EA580C] hover:bg-amber-100 text-xs font-semibold"
              title="Cek & Setujui Materi"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Cek
            </button>
          )}
          {canModifyRow(r) && (
            <>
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
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <Layout title="Materi Ajar & Bank Soal">
      <PageHeader
        title="Materi Ajar & Bank Soal"
        subtitle="Penyusunan materi dan bank soal oleh guru dengan pengecekan langsung oleh Admin & Owner"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Buat Materi / Soal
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
        searchPlaceholder="Cari judul, mapel, atau nama pembuat..."
        filters={
          <>
            <div className="w-40">
              <AppSelect options={JENIS_FILTER_OPTIONS} value={jenisFilter} onChange={(val) => setJenisFilter(val)} />
            </div>
            <div className="w-44">
              <AppSelect options={jenjangMapelFilterOptions} value={jenjangFilter} onChange={(val) => setJenjangFilter(val)} />
            </div>
            <div className="w-48">
              <AppSelect
                options={REVIEW_STATUS_FILTER_OPTIONS}
                value={reviewFilter}
                onChange={(val) => setReviewFilter(val)}
              />
            </div>
          </>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
        emptyTitle="Belum ada materi atau bank soal"
        emptyDescription="Guru, admin, dan owner dapat menambahkan materi ajar dan bank soal di sini."
      />

      {/* Modal Detail Materi */}
      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        title={detailRow?.judul || 'Detail Materi'}
        size="lg"
      >
        {detailRow && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-[#EA580C]">
                {detailRow.jenis}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                {detailRow.jenjang} • {detailRow.mata_pelajaran}
              </span>
              <StatusBadge status={detailRow.status_review} />
            </div>

            {detailRow.deskripsi && (
              <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3">
                {detailRow.deskripsi}
              </p>
            )}

            {detailRow.konten_ringkas && (
              <div>
                <p className="text-xs font-bold uppercase text-slate-500 mb-1">Isi / Rangkuman Soal &amp; Materi</p>
                <div className="p-4 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                  {detailRow.konten_ringkas}
                </div>
              </div>
            )}

            {detailRow.catatan_admin && (
              <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900">
                <p className="font-bold">Catatan Pengecekan ({detailRow.direview_oleh || 'Admin'}):</p>
                <p className="mt-0.5">{detailRow.catatan_admin}</p>
              </div>
            )}

            {detailRow.file_url && (
              <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <FileText className="w-4 h-4 text-[#EA580C]" />
                  Dokumen Materi / Soal
                </div>
                <a
                  href={getAssetUrl(detailRow.file_url)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EA580C] text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Buka / Unduh File
                </a>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modal Review Admin / Owner */}
      <Modal
        open={Boolean(reviewModal)}
        onClose={() => setReviewModal(null)}
        title={`Pengecekan Admin • ${reviewModal?.judul || ''}`}
        size="md"
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          <FormField label="Status Pengecekan" required>
            <AppSelect
              options={REVIEW_DECISION_OPTIONS}
              value={reviewForm.status_review}
              onChange={(val) => setReviewForm((f) => ({ ...f, status_review: val }))}
            />
          </FormField>
          <FormField label="Catatan / Masukan Admin ke Guru">
            <textarea
              rows={3}
              className={inputClass}
              value={reviewForm.catatan_admin}
              onChange={(e) => setReviewForm((f) => ({ ...f, catatan_admin: e.target.value }))}
              placeholder="Tuliskan hasil pengecekan atau poin revisi jika perlu..."
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReviewModal(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Hasil Cek'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Tambah / Edit Materi */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Materi / Bank Soal' : 'Buat Materi Ajar / Bank Soal'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Judul Materi / Bank Soal" required>
            <input
              type="text"
              className={inputClass}
              value={form.judul}
              onChange={(e) => setForm((f) => ({ ...f, judul: e.target.value }))}
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Jenis Dokumen" required>
              <AppSelect
                options={JENIS_OPTIONS}
                value={form.jenis}
                onChange={(val) => setForm((f) => ({ ...f, jenis: val }))}
              />
            </FormField>
            <FormField label="Jenjang / Program" required>
              <AppSelect
                options={jenjangMapelOptions}
                value={form.jenjang}
                onChange={(val) => setForm((f) => ({ ...f, jenjang: val }))}
              />
            </FormField>
            <FormField label="Mata Pelajaran" required>
              <input
                type="text"
                list="master-mapel-list"
                placeholder="Contoh: Baca Tulis, Matematika, Bahasa Inggris"
                className={inputClass}
                value={form.mata_pelajaran}
                onChange={(e) => setForm((f) => ({ ...f, mata_pelajaran: e.target.value }))}
                required
              />
              <datalist id="master-mapel-list">
                {mapelOnlyOptions.map((opt) => (
                  <option key={opt.value} value={opt.value} />
                ))}
              </datalist>
            </FormField>
            <FormField label="Tingkat Kesulitan">
              <AppSelect
                options={KESULITAN_OPTIONS}
                value={form.tingkat_kesulitan}
                onChange={(val) => setForm((f) => ({ ...f, tingkat_kesulitan: val }))}
              />
            </FormField>
          </div>

          <FormField label="Deskripsi Singkat">
            <input
              type="text"
              className={inputClass}
              value={form.deskripsi}
              onChange={(e) => setForm((f) => ({ ...f, deskripsi: e.target.value }))}
            />
          </FormField>

          <FormField label="Konten Ringkas / Daftar Soal">
            <textarea
              rows={5}
              className={inputClass}
              value={form.konten_ringkas}
              onChange={(e) => setForm((f) => ({ ...f, konten_ringkas: e.target.value }))}
              placeholder="Tuliskan poin materi ajar atau butir latihan soal..."
            />
          </FormField>

          <FormField label="Upload File PDF / Gambar Soal (Opsional)">
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-semibold text-slate-600">
              <Upload className="w-4 h-4 text-[#EA580C]" />
              <span>{uploadFile ? uploadFile.name : 'Pilih file PDF / gambar materi atau soal...'}</span>
              <input
                type="file"
                accept=".pdf,image/*,.doc,.docx"
                className="hidden"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
            >
              <BookOpen className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Materi'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
