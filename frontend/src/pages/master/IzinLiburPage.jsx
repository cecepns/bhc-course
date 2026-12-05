import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, X, Plus, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { formatTanggal } from '@/utils/format';

export function IzinGuruAdminPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.IZIN.LIST, { page, limit, status: statusFilter });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [statusFilter]);

  const handleAction = async (id, status) => {
    try {
      await requestPut(API_ENDPOINTS.IZIN.STATUS(id), { status });
      toast.success(`Pengajuan izin ${status}`);
      fetchList(pagination.page, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'nama_guru',
      label: 'Tentor',
      render: (r) => <span className="font-semibold text-slate-900">{r.nama_guru}</span>,
    },
    { key: 'jenis', label: 'Jenis', render: (r) => <StatusBadge status={r.jenis} /> },
    {
      key: 'tanggal',
      label: 'Rentang Tanggal',
      render: (r) => (
        <span className="text-sm text-slate-700">
          {formatTanggal(r.tanggal_mulai)} - {formatTanggal(r.tanggal_selesai)}
        </span>
      ),
    },
    { key: 'alasan', label: 'Alasan' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (r) =>
        r.status === 'pending' ? (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleAction(r.id, 'disetujui')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold"
            >
              <Check className="w-3.5 h-3.5" />
              Setujui
            </button>
            <button
              type="button"
              onClick={() => handleAction(r.id, 'ditolak')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold"
            >
              <X className="w-3.5 h-3.5" />
              Tolak
            </button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Selesai</span>
        ),
    },
  ];

  return (
    <Layout title="Pengajuan Izin Tentor">
      <PageHeader title="Pengajuan Izin Tentor" />
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        error={error}
        onRetry={() => fetchList(pagination.page, pagination.limit)}
        filters={
          <div className="w-40">
            <AppSelect
              value={statusFilter}
              onChange={(val) => setStatusFilter(val)}
              options={[
                { value: '', label: 'Semua Status' },
                { value: 'pending', label: 'Pending' },
                { value: 'disetujui', label: 'Disetujui' },
                { value: 'ditolak', label: 'Ditolak' },
              ]}
            />
          </div>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />
    </Layout>
  );
}

export function HariLiburPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ tanggal: '', keterangan: '' });

  const fetchList = useCallback(async (page = 1, limit = pagination.limit) => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.HARI_LIBUR.LIST, { page, limit });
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
      await requestPost(API_ENDPOINTS.HARI_LIBUR.LIST, form);
      toast.success('Hari libur ditambahkan');
      setModalOpen(false);
      setForm({ tanggal: '', keterangan: '' });
      fetchList(pagination.page, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    { key: 'tanggal', label: 'Tanggal', render: (r) => <span className="font-semibold">{formatTanggal(r.tanggal)}</span> },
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
              title: 'Hapus Hari Libur',
              message: `Hapus ${r.keterangan}?`,
              onConfirm: async () => {
                await requestDelete(API_ENDPOINTS.HARI_LIBUR.DETAIL(r.id));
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
    <Layout title="Hari Libur">
      <PageHeader
        title="Kalender Hari Libur"
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Tambah Hari Libur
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
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Hari Libur" size="sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Tanggal" required>
            <AppDatePicker value={form.tanggal} onChange={(val) => setForm((f) => ({ ...f, tanggal: val }))} required />
          </FormField>
          <FormField label="Keterangan" required>
            <input type="text" className={inputClass} value={form.keterangan} onChange={(e) => setForm((f) => ({ ...f, keterangan: e.target.value }))} required />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">
              Simpan
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
