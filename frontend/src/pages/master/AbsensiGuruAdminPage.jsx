import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { BULAN_OPTIONS } from '@/utils/options';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet, requestPut } from '@/utils/request';
import { formatTanggal } from '@/utils/format';

export function AbsensiGuruAdminPage() {
  const now = new Date();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [statusKedisiplinan, setStatusKedisiplinan] = useState('');
  const [editModal, setEditModal] = useState(null);
  const [editForm, setEditForm] = useState({ jam_datang: '', jam_pulang: '', catatan: '' });
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.ABSENSI_GURU.LIST, {
          page,
          limit,
          search: debouncedSearch,
          bulan,
          tahun,
          status_kedisiplinan: statusKedisiplinan,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, bulan, tahun, statusKedisiplinan, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, bulan, tahun, statusKedisiplinan]);

  const openEditJam = (r) => {
    setEditModal(r);
    setEditForm({
      jam_datang: r.jam_datang ? String(r.jam_datang).slice(11, 16) : '',
      jam_pulang: r.jam_pulang ? String(r.jam_pulang).slice(11, 16) : '',
      catatan: r.catatan || '',
    });
  };

  const handleSaveJam = async (e) => {
    e.preventDefault();
    if (!editModal) return;
    setSaving(true);
    try {
      await requestPut(API_ENDPOINTS.ABSENSI_GURU.DETAIL(editModal.id), editForm);
      toast.success('Jam absensi tentor diperbarui');
      setEditModal(null);
      fetchList(pagination.page, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'tanggal',
      label: 'Tanggal',
      render: (r) => <span className="font-medium text-slate-800">{formatTanggal(r.tanggal)}</span>,
    },
    {
      key: 'nama_guru',
      label: 'Tentor',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_guru}</p>
          <p className="text-xs text-slate-400 font-mono">{r.nip}</p>
        </div>
      ),
    },
    {
      key: 'jam_datang',
      label: 'Jam Datang (Radius)',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 tabular-nums">
            {r.jam_datang ? String(r.jam_datang).slice(11, 16) : '-'}
          </p>
          <p className="text-xs text-slate-500">{r.jarak_datang_meter ?? '-'} m dari lokasi</p>
        </div>
      ),
    },
    {
      key: 'jam_pulang',
      label: 'Jam Pulang (Radius)',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 tabular-nums">
            {r.jam_pulang ? String(r.jam_pulang).slice(11, 16) : '-'}
          </p>
          <p className="text-xs text-slate-500">
            {r.jarak_pulang_meter != null ? `${r.jarak_pulang_meter} m dari lokasi` : 'Belum pulang'}
          </p>
        </div>
      ),
    },
    {
      key: 'status_kedisiplinan',
      label: 'Kedisiplinan',
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge status={r.status_kedisiplinan} />
          {r.menit_terlambat > 0 && (
            <p className="text-xs text-rose-600 font-medium">Terlambat {r.menit_terlambat} menit</p>
          )}
        </div>
      ),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (r) => (
        <button
          type="button"
          onClick={() => openEditJam(r)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-slate-600 hover:text-[#EA580C] hover:bg-amber-50 text-xs font-semibold"
          title="Edit Jam Absensi"
        >
          <Pencil className="w-3.5 h-3.5" />
          Edit Jam
        </button>
      ),
    },
  ];

  return (
    <Layout title="Rekap Absensi Tentor">
      <PageHeader title="Rekap Absensi & Kedisiplinan Tentor" />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        error={error}
        onRetry={() => fetchList(pagination.page, pagination.limit)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama atau NIP tentor..."
        filters={
          <>
            <div className="w-36">
              <AppSelect options={BULAN_OPTIONS} value={bulan} onChange={(val) => setBulan(Number(val))} />
            </div>
            <input
              type="number"
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value))}
              className="w-24 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white"
            />
            <div className="w-40">
              <AppSelect
                value={statusKedisiplinan}
                onChange={(val) => setStatusKedisiplinan(val)}
                options={[
                  { value: '', label: 'Semua Status' },
                  { value: 'tepat_waktu', label: 'Tepat Waktu' },
                  { value: 'terlambat', label: 'Terlambat' },
                ]}
              />
            </div>
          </>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal open={Boolean(editModal)} onClose={() => setEditModal(null)} title={`Edit Jam Absensi — ${editModal?.nama_guru || ''}`} size="sm">
        <form onSubmit={handleSaveJam} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Jam Datang" required>
              <input
                type="time"
                className={inputClass}
                value={editForm.jam_datang}
                onChange={(e) => setEditForm((f) => ({ ...f, jam_datang: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Jam Pulang">
              <input
                type="time"
                className={inputClass}
                value={editForm.jam_pulang}
                onChange={(e) => setEditForm((f) => ({ ...f, jam_pulang: e.target.value }))}
              />
            </FormField>
          </div>
          <FormField label="Catatan">
            <input
              type="text"
              className={inputClass}
              value={editForm.catatan}
              onChange={(e) => setEditForm((f) => ({ ...f, catatan: e.target.value }))}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
