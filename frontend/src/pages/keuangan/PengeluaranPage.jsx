import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { BULAN_OPTIONS } from '@/utils/options';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost } from '@/utils/request';
import { formatRupiah, formatTanggal } from '@/utils/format';

export function PengeluaranPage() {
  const now = new Date();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    tanggal: now.toISOString().slice(0, 10),
    kategori: 'Operasional',
    deskripsi: '',
    nominal: '',
  });
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      try {
        const res = await requestGet(API_ENDPOINTS.PENGELUARAN.LIST, {
          page,
          limit,
          search: debouncedSearch,
          bulan,
          tahun,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, bulan, tahun, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, bulan, tahun]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await requestPost(API_ENDPOINTS.PENGELUARAN.LIST, form);
      toast.success('Pengeluaran dicatat');
      setModalOpen(false);
      setForm({ tanggal: now.toISOString().slice(0, 10), kategori: 'Operasional', deskripsi: '', nominal: '' });
      fetchList(1, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'tanggal', label: 'Tanggal', render: (r) => formatTanggal(r.tanggal) },
    { key: 'kategori', label: 'Kategori', render: (r) => <span className="font-semibold text-slate-700">{r.kategori}</span> },
    { key: 'deskripsi', label: 'Keterangan' },
    { key: 'nominal', label: 'Nominal', render: (r) => <span className="font-bold text-rose-600 tabular-nums">{formatRupiah(r.nominal)}</span> },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (r) => (
        <button
          type="button"
          onClick={() =>
            confirmToast({
              title: 'Hapus Pengeluaran',
              message: `Hapus catatan ${r.deskripsi}?`,
              onConfirm: async () => {
                await requestDelete(API_ENDPOINTS.PENGELUARAN.DETAIL(r.id));
                toast.success('Dihapus');
                fetchList(pagination.page, pagination.limit);
              },
            })
          }
          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <Layout title="Pengeluaran Unit">
      <PageHeader
        title="Pengeluaran Unit Operasional"
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#7C1248] text-white text-sm font-semibold">
            <Plus className="w-4 h-4" />
            Catat Pengeluaran
          </button>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari deskripsi atau kategori..."
        filters={
          <>
            <div className="w-36">
              <AppSelect options={BULAN_OPTIONS} value={bulan} onChange={(val) => setBulan(Number(val))} />
            </div>
            <input type="number" value={tahun} onChange={(e) => setTahun(Number(e.target.value))} className="w-24 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white" />
          </>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Catat Pengeluaran Unit" size="sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Tanggal" required>
            <AppDatePicker value={form.tanggal} onChange={(val) => setForm((f) => ({ ...f, tanggal: val }))} required />
          </FormField>
          <FormField label="Kategori" required>
            <AppSelect
              value={form.kategori}
              onChange={(val) => setForm((f) => ({ ...f, kategori: val }))}
              options={[
                { value: 'Operasional', label: 'Operasional' },
                { value: 'Utilitas', label: 'Utilitas (Listrik, Internet, Air)' },
                { value: 'Sewa & Kebersihan', label: 'Sewa & Kebersihan' },
                { value: 'Perlengkapan Belajar', label: 'Perlengkapan Belajar' },
                { value: 'Lainnya', label: 'Lainnya' },
              ]}
            />
          </FormField>
          <FormField label="Deskripsi" required>
            <input type="text" className={inputClass} value={form.deskripsi} onChange={(e) => setForm((f) => ({ ...f, deskripsi: e.target.value }))} required />
          </FormField>
          <FormField label="Nominal (Rp)" required>
            <input type="number" className={inputClass} value={form.nominal} onChange={(e) => setForm((f) => ({ ...f, nominal: e.target.value }))} required />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#7C1248] text-white text-sm font-semibold">{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
