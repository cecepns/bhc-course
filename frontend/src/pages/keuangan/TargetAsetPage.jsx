import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { BULAN_OPTIONS } from '@/utils/options';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost } from '@/utils/request';
import { NAMA_BULAN, formatRupiah, formatTanggal } from '@/utils/format';

export function TargetBulananPage() {
  const now = new Date();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    bulan: now.getMonth() + 1,
    tahun: now.getFullYear(),
    target_pendapatan: 10000000,
    target_siswa_aktif: 35,
    catatan: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.TARGET);
      setRows(res.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await requestPost(API_ENDPOINTS.TARGET, form);
      toast.success('Target bulanan disimpan');
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    { key: 'periode', label: 'Periode', render: (r) => <span className="font-bold">{NAMA_BULAN[r.bulan - 1]} {r.tahun}</span> },
    { key: 'target_pendapatan', label: 'Target Pendapatan', render: (r) => <span className="font-bold text-[#7C1248] tabular-nums">{formatRupiah(r.target_pendapatan)}</span> },
    { key: 'target_siswa_aktif', label: 'Target Siswa Aktif', render: (r) => <span className="font-semibold tabular-nums">{r.target_siswa_aktif} siswa</span> },
    { key: 'catatan', label: 'Catatan', render: (r) => r.catatan || '-' },
  ];

  return (
    <Layout title="Target Bulanan">
      <PageHeader
        title="Target Bulanan"
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#7C1248] text-white text-sm font-semibold">
            <Plus className="w-4 h-4" />
            Atur Target
          </button>
        }
      />
      <DataTable columns={columns} data={rows} loading={loading} />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Atur Target Bulanan" size="sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Bulan">
              <AppSelect options={BULAN_OPTIONS} value={form.bulan} onChange={(val) => setForm((f) => ({ ...f, bulan: Number(val) }))} />
            </FormField>
            <FormField label="Tahun">
              <input type="number" className={inputClass} value={form.tahun} onChange={(e) => setForm((f) => ({ ...f, tahun: Number(e.target.value) }))} />
            </FormField>
          </div>
          <FormField label="Target Pendapatan (Rp)" required>
            <input type="number" className={inputClass} value={form.target_pendapatan} onChange={(e) => setForm((f) => ({ ...f, target_pendapatan: e.target.value }))} required />
          </FormField>
          <FormField label="Target Siswa Aktif" required>
            <input type="number" className={inputClass} value={form.target_siswa_aktif} onChange={(e) => setForm((f) => ({ ...f, target_siswa_aktif: e.target.value }))} required />
          </FormField>
          <FormField label="Catatan">
            <input type="text" className={inputClass} value={form.catatan} onChange={(e) => setForm((f) => ({ ...f, catatan: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#7C1248] text-white text-sm font-semibold">Simpan</button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}

export function AsetModalPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    jenis: 'aset',
    nama_item: '',
    nominal: '',
    keterangan: '',
  });

  const fetchList = useCallback(async (page = 1, limit = pagination.limit) => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.ASET_MODAL.LIST, { page, limit });
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [pagination.limit]);

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await requestPost(API_ENDPOINTS.ASET_MODAL.LIST, form);
      toast.success('Data aset/modal dicatat');
      setModalOpen(false);
      setForm({ tanggal: new Date().toISOString().slice(0, 10), jenis: 'aset', nama_item: '', nominal: '', keterangan: '' });
      fetchList(1, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    { key: 'tanggal', label: 'Tanggal', render: (r) => formatTanggal(r.tanggal) },
    { key: 'jenis', label: 'Jenis', render: (r) => <StatusBadge status={r.jenis} /> },
    { key: 'nama_item', label: 'Nama Item', render: (r) => <span className="font-semibold">{r.nama_item}</span> },
    { key: 'nominal', label: 'Nominal', render: (r) => <span className="font-bold tabular-nums">{formatRupiah(r.nominal)}</span> },
    { key: 'keterangan', label: 'Keterangan' },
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
              title: 'Hapus Item',
              message: `Hapus ${r.nama_item}?`,
              onConfirm: async () => {
                await requestDelete(API_ENDPOINTS.ASET_MODAL.DETAIL(r.id));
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
    <Layout title="Aset & Modal Owner">
      <PageHeader
        title="Aset & Modal Owner"
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#7C1248] text-white text-sm font-semibold">
            <Plus className="w-4 h-4" />
            Tambah Data
          </button>
        }
      />
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Catat Aset / Modal / Prive" size="sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Tanggal" required>
            <AppDatePicker value={form.tanggal} onChange={(val) => setForm((f) => ({ ...f, tanggal: val }))} required />
          </FormField>
          <FormField label="Jenis" required>
            <AppSelect
              value={form.jenis}
              onChange={(val) => setForm((f) => ({ ...f, jenis: val }))}
              options={[
                { value: 'aset', label: 'Aset Inventaris' },
                { value: 'modal', label: 'Setoran Modal' },
                { value: 'prive', label: 'Prive Owner' },
              ]}
            />
          </FormField>
          <FormField label="Nama Item" required>
            <input type="text" className={inputClass} value={form.nama_item} onChange={(e) => setForm((f) => ({ ...f, nama_item: e.target.value }))} required />
          </FormField>
          <FormField label="Nominal (Rp)" required>
            <input type="number" className={inputClass} value={form.nominal} onChange={(e) => setForm((f) => ({ ...f, nominal: e.target.value }))} required />
          </FormField>
          <FormField label="Keterangan">
            <input type="text" className={inputClass} value={form.keterangan} onChange={(e) => setForm((f) => ({ ...f, keterangan: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#7C1248] text-white text-sm font-semibold">Simpan</button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
