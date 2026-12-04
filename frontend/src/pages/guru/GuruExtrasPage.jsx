import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, School, Clock } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { useAuth } from '@/hooks/useAuth';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet, requestPost } from '@/utils/request';
import { NAMA_BULAN, formatJam, formatRupiah, formatTanggal } from '@/utils/format';

export function GuruJadwalPage() {
  const { user } = useAuth();
  const [kelasList, setKelasList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    requestGet(API_ENDPOINTS.KELAS.LIST, { limit: 100, guru_id: user?.guru_id || '' })
      .then((res) => setKelasList(res.data || []))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [user?.guru_id]);

  return (
    <Layout title="Jadwal Mengajar Saya">
      <PageHeader title="Jadwal Kelas & Mengajar" />
      {loading ? (
        <div className="h-40 rounded-2xl bg-slate-200/70 animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {kelasList.map((k) => (
            <div key={k.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <StatusBadge status={k.kategori} />
                <span className="text-xs font-bold text-slate-500 tabular-nums">
                  {k.terisi} / {k.kapasitas_maksimal} Siswa
                </span>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <School className="w-4 h-4 text-[#EA580C]" />
                  {k.nama_kelas}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{k.nama_program}</p>
              </div>
              <div className="text-xs text-slate-600 pt-2 border-t border-slate-100 space-y-1">
                <p className="flex items-center gap-1.5 font-medium">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {k.hari} • {formatJam(k.jam_mulai)} - {formatJam(k.jam_selesai)}
                </p>
                <p>Ruangan: {k.ruangan}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}

export function GuruIzinPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    tanggal_mulai: new Date().toISOString().slice(0, 10),
    tanggal_selesai: new Date().toISOString().slice(0, 10),
    jenis: 'izin',
    alasan: '',
  });

  const fetchList = useCallback(async (page = 1, limit = pagination.limit) => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.IZIN.LIST, { page, limit });
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [pagination.limit]);

  useEffect(() => {
    fetchList(1, 10);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await requestPost(API_ENDPOINTS.IZIN.LIST, form);
      toast.success('Pengajuan izin dikirim');
      setModalOpen(false);
      fetchList(1, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    { key: 'jenis', label: 'Jenis', render: (r) => <StatusBadge status={r.jenis} /> },
    {
      key: 'tanggal',
      label: 'Tanggal',
      render: (r) => `${formatTanggal(r.tanggal_mulai)} - ${formatTanggal(r.tanggal_selesai)}`,
    },
    { key: 'alasan', label: 'Alasan' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <Layout title="Pengajuan Izin">
      <PageHeader
        title="Pengajuan Izin Saya"
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">
            <Plus className="w-4 h-4" />
            Ajukan Izin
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
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Ajukan Izin / Cuti" size="sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Jenis" required>
            <AppSelect
              value={form.jenis}
              onChange={(val) => setForm((f) => ({ ...f, jenis: val }))}
              options={[
                { value: 'izin', label: 'Izin' },
                { value: 'sakit', label: 'Sakit' },
                { value: 'cuti', label: 'Cuti' },
              ]}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Mulai" required>
              <AppDatePicker value={form.tanggal_mulai} onChange={(val) => setForm((f) => ({ ...f, tanggal_mulai: val }))} required />
            </FormField>
            <FormField label="Selesai" required>
              <AppDatePicker value={form.tanggal_selesai} onChange={(val) => setForm((f) => ({ ...f, tanggal_selesai: val }))} required />
            </FormField>
          </div>
          <FormField label="Alasan" required>
            <textarea rows={3} className={inputClass} value={form.alasan} onChange={(e) => setForm((f) => ({ ...f, alasan: e.target.value }))} required />
          </FormField>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">Kirim</button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}

export function GuruSlipGajiPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const fetchList = useCallback(async (page = 1, limit = pagination.limit) => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.GAJI.REGISTER, { page, limit });
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [pagination.limit]);

  useEffect(() => {
    fetchList(1, 10);
  }, []);

  const columns = [
    { key: 'no_slip', label: 'No. Slip', render: (r) => <span className="font-mono font-bold text-xs">{r.no_slip}</span> },
    { key: 'periode', label: 'Periode', render: (r) => `${NAMA_BULAN[r.bulan - 1]} ${r.tahun}` },
    { key: 'skema_gaji', label: 'Skema', render: (r) => <StatusBadge status={r.skema_gaji} /> },
    { key: 'gaji_pokok', label: 'Gaji Pokok', render: (r) => <span className="tabular-nums">{formatRupiah(r.gaji_pokok)}</span> },
    { key: 'bonus', label: 'Bonus', render: (r) => <span className="text-emerald-600 tabular-nums">+{formatRupiah(r.total_bonus)}</span> },
    { key: 'kasbon', label: 'Kasbon', render: (r) => <span className="text-rose-600 tabular-nums">-{formatRupiah(r.total_kasbon)}</span> },
    { key: 'gaji_bersih', label: 'Gaji Bersih', render: (r) => <span className="font-extrabold text-[#EA580C] tabular-nums">{formatRupiah(r.gaji_bersih)}</span> },
  ];

  return (
    <Layout title="Slip Gaji Saya">
      <PageHeader title="Riwayat Slip Gaji Saya" />
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />
    </Layout>
  );
}
