import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarDays, Eye, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { BULAN_ALL_OPTIONS } from '@/utils/options';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { NAMA_BULAN, formatTanggal } from '@/utils/format';
import { printNotulensiRapat } from '@/utils/printReport';

const STATUS_RAPAT_OPTIONS = [
  { value: 'final', label: 'Final (Terbit)' },
  { value: 'draft', label: 'Draft' },
];

export function RapatBulananPage() {
  const { user } = useAuth();
  const canManage = ['owner', 'admin'].includes(user?.role);

  const now = new Date();
  const defaultFirstOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

  const makeInitialForm = () => ({
    judul_rapat: `Rapat Evaluasi Awal Bulan ${NAMA_BULAN[now.getMonth()]} ${now.getFullYear()}`,
    tanggal_rapat: defaultFirstOfMonth,
    pimpinan_rapat: user?.nama || '',
    peserta: '',
    agenda: '',
    hasil_keputusan: '',
    tindak_lanjut: '',
    status: 'final',
  });

  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [bulan, setBulan] = useState('');
  const [tahun, setTahun] = useState(now.getFullYear());
  const [settings, setSettings] = useState({});

  const [modalOpen, setModalOpen] = useState(false);
  const [detailRow, setDetailRow] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(makeInitialForm);
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.RAPAT.LIST, {
          page,
          limit,
          search: debouncedSearch,
          bulan,
          tahun,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, bulan, tahun, pagination.limit]
  );

  useEffect(() => {
    requestGet(API_ENDPOINTS.PENGATURAN)
      .then((res) => setSettings(res.data || {}))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, bulan, tahun]);

  const openCreate = () => {
    setEditing(null);
    setForm(makeInitialForm());
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      judul_rapat: row.judul_rapat || '',
      tanggal_rapat: String(row.tanggal_rapat || '').slice(0, 10),
      pimpinan_rapat: row.pimpinan_rapat || '',
      peserta: row.peserta || '',
      agenda: row.agenda || '',
      hasil_keputusan: row.hasil_keputusan || '',
      tindak_lanjut: row.tindak_lanjut || '',
      status: row.status || 'final',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const dt = new Date(`${form.tanggal_rapat}T00:00:00`);
      const payload = {
        ...form,
        bulan: dt.getMonth() + 1,
        tahun: dt.getFullYear(),
      };
      if (editing) {
        await requestPut(API_ENDPOINTS.RAPAT.DETAIL(editing.id), payload);
        toast.success('Notulensi rapat diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.RAPAT.LIST, payload);
        toast.success('Catatan rapat bulanan tersimpan');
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
      title: 'Hapus Catatan Rapat',
      message: `Hapus notulensi "${row.judul_rapat}"?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.RAPAT.DETAIL(row.id));
          toast.success('Catatan rapat dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const columns = [
    {
      key: 'tanggal_rapat',
      label: 'Periode Awal Bulan',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">
            {NAMA_BULAN[Number(r.bulan || 1) - 1]} {r.tahun}
          </p>
          <p className="text-xs text-slate-500">{formatTanggal(r.tanggal_rapat)}</p>
        </div>
      ),
    },
    {
      key: 'judul_rapat',
      label: 'Judul & Pimpinan Rapat',
      render: (r) => (
        <div className="max-w-md">
          <p className="font-semibold text-[#EA580C]">{r.judul_rapat}</p>
          <p className="text-xs text-slate-500">Pimpinan: {r.pimpinan_rapat}</p>
        </div>
      ),
    },
    {
      key: 'agenda',
      label: 'Ringkasan Agenda',
      render: (r) => <p className="text-xs text-slate-600 line-clamp-2 max-w-sm whitespace-pre-line">{r.agenda}</p>,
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
            onClick={() => setDetailRow(r)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-[#EA580C] hover:bg-amber-100 text-xs font-semibold"
          >
            <Eye className="w-3.5 h-3.5" />
            Notulensi
          </button>
          <button
            type="button"
            onClick={() => printNotulensiRapat(r, settings)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#EA580C] hover:bg-amber-50"
            title="Cetak / Simpan PDF Notulensi"
          >
            <Printer className="w-4 h-4" />
          </button>
          {canManage && (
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
    <Layout title="Catatan Rapat Bulanan">
      <PageHeader
        title="Catatan Rapat Bulanan"
        subtitle="Notulensi rapat rutin awal bulan antara Owner, Admin, dan seluruh Guru"
        actions={
          canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Buat Notulensi Rapat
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
        searchPlaceholder="Cari judul, agenda, atau keputusan rapat..."
        filters={
          <>
            <div className="w-40">
              <AppSelect options={BULAN_ALL_OPTIONS} value={bulan} onChange={(val) => setBulan(val)} />
            </div>
            <input
              type="number"
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value))}
              className="w-24 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white"
            />
          </>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
        emptyTitle="Belum ada catatan rapat"
        emptyDescription="Catatan rapat rutin awal bulan akan muncul di sini."
      />

      {/* Modal Detail & Print Notulensi */}
      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        title={detailRow?.judul_rapat || 'Notulensi Rapat'}
        size="lg"
      >
        {detailRow && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div>
                <p className="text-slate-400">Tanggal Rapat</p>
                <p className="font-bold text-slate-800">{formatTanggal(detailRow.tanggal_rapat)}</p>
              </div>
              <div>
                <p className="text-slate-400">Pimpinan Rapat</p>
                <p className="font-bold text-slate-800">{detailRow.pimpinan_rapat}</p>
              </div>
              <div>
                <p className="text-slate-400">Status</p>
                <div className="mt-0.5">
                  <StatusBadge status={detailRow.status} />
                </div>
              </div>
              {detailRow.peserta && (
                <div className="sm:col-span-3 pt-2 border-t border-slate-200">
                  <p className="text-slate-400">Peserta Rapat</p>
                  <p className="font-medium text-slate-700">{detailRow.peserta}</p>
                </div>
              )}
            </div>

            <div>
              <p className="text-xs font-bold uppercase text-slate-500 mb-1">Agenda Rapat</p>
              <div className="p-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 whitespace-pre-line">
                {detailRow.agenda}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase text-slate-500 mb-1">Hasil Keputusan</p>
              <div className="p-3 rounded-xl border border-amber-100 bg-amber-50/40 text-sm text-slate-800 whitespace-pre-line">
                {detailRow.hasil_keputusan}
              </div>
            </div>

            {detailRow.tindak_lanjut && (
              <div>
                <p className="text-xs font-bold uppercase text-slate-500 mb-1">Tindak Lanjut</p>
                <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 text-sm text-slate-800 whitespace-pre-line">
                  {detailRow.tindak_lanjut}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => printNotulensiRapat(detailRow, settings)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
              >
                <Printer className="w-4 h-4" />
                Cetak / Simpan PDF
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Tambah / Edit Rapat */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Catatan Rapat' : 'Buat Catatan Rapat Awal Bulan'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <FormField label="Judul Rapat" required>
                <input
                  type="text"
                  className={inputClass}
                  value={form.judul_rapat}
                  onChange={(e) => setForm((f) => ({ ...f, judul_rapat: e.target.value }))}
                  required
                />
              </FormField>
            </div>
            <FormField label="Tanggal Rapat" required>
              <AppDatePicker
                value={form.tanggal_rapat}
                onChange={(val) => setForm((f) => ({ ...f, tanggal_rapat: val }))}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Pimpinan Rapat" required>
              <input
                type="text"
                className={inputClass}
                value={form.pimpinan_rapat}
                onChange={(e) => setForm((f) => ({ ...f, pimpinan_rapat: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Status Dokumen">
              <AppSelect
                options={STATUS_RAPAT_OPTIONS}
                value={form.status}
                onChange={(val) => setForm((f) => ({ ...f, status: val }))}
              />
            </FormField>
          </div>

          <FormField label="Peserta Hadir">
            <input
              type="text"
              placeholder="Contoh: Owner, Admin, Kak Sinta, Kak Bagas..."
              className={inputClass}
              value={form.peserta}
              onChange={(e) => setForm((f) => ({ ...f, peserta: e.target.value }))}
            />
          </FormField>

          <FormField label="Agenda Rapat" required>
            <textarea
              rows={3}
              className={inputClass}
              value={form.agenda}
              onChange={(e) => setForm((f) => ({ ...f, agenda: e.target.value }))}
              placeholder="1. Evaluasi bulan lalu..."
              required
            />
          </FormField>

          <FormField label="Hasil Keputusan & Pembahasan" required>
            <textarea
              rows={4}
              className={inputClass}
              value={form.hasil_keputusan}
              onChange={(e) => setForm((f) => ({ ...f, hasil_keputusan: e.target.value }))}
              required
            />
          </FormField>

          <FormField label="Rencana Tindak Lanjut (Action Plan)">
            <textarea
              rows={2}
              className={inputClass}
              value={form.tindak_lanjut}
              onChange={(e) => setForm((f) => ({ ...f, tindak_lanjut: e.target.value }))}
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
              <CalendarDays className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Notulensi'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
