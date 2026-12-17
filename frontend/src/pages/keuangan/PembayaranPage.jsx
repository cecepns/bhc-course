import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Receipt, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { KuitansiModal } from '@/components/KuitansiModal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect, AsyncApiSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { BULAN_ALL_OPTIONS, BULAN_OPTIONS } from '@/utils/options';
import { useJenjangMapel } from '@/hooks/useJenjangMapel';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost } from '@/utils/request';
import { NAMA_BULAN, formatRupiah, formatTanggal } from '@/utils/format';

export function PembayaranPage() {
  const { jenjangMapelFilterOptions } = useJenjangMapel();
  const now = new Date();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [bulan, setBulan] = useState('');
  const [tahun, setTahun] = useState(now.getFullYear());
  const [jenjang, setJenjang] = useState('');

  const [siswaList, setSiswaList] = useState([]);
  const [settings, setSettings] = useState({});
  const [modalOpen, setModalOpen] = useState(false);
  const [kuitansiRow, setKuitansiRow] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    siswa_id: '',
    jenis_pembayaran: 'spp',
    bulan: now.getMonth() + 1,
    tahun: now.getFullYear(),
    nominal: '',
    metode: 'transfer',
    tanggal_bayar: now.toISOString().slice(0, 10),
    keterangan: '',
  });

  const loadRefs = useCallback(async () => {
    try {
      const [sRes, pRes] = await Promise.all([
        requestGet(API_ENDPOINTS.SISWA.LIST, { limit: 100, status: 'aktif' }),
        requestGet(API_ENDPOINTS.PENGATURAN),
      ]);
      setSiswaList(sRes.data || []);
      setSettings(pRes.data || {});
    } catch {
      // Ignore
    }
  }, []);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      try {
        const res = await requestGet(API_ENDPOINTS.PEMBAYARAN.LIST, {
          page,
          limit,
          search: debouncedSearch,
          bulan,
          tahun,
          jenjang,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, bulan, tahun, jenjang, pagination.limit]
  );

  useEffect(() => {
    loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, bulan, tahun, jenjang]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await requestPost(API_ENDPOINTS.PEMBAYARAN.LIST, form);
      toast.success('Pembayaran tersimpan & kuitansi siap dikirim');
      setModalOpen(false);
      fetchList(1, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'no_kuitansi',
      label: 'No. Kuitansi',
      render: (r) => (
        <div>
          <p className="font-mono font-bold text-slate-900 text-xs">{r.no_kuitansi}</p>
          <p className="text-xs text-slate-500">{formatTanggal(r.tanggal_bayar)}</p>
        </div>
      ),
    },
    {
      key: 'nama_siswa',
      label: 'Siswa',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_siswa}</p>
          <p className="text-xs text-slate-500">
            {r.nama_program}
            {r.jenjang ? ` • ${r.jenjang}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'jenis',
      label: 'Jenis / Periode',
      render: (r) => (
        <span className="text-xs font-semibold uppercase text-slate-700">
          {r.jenis_pembayaran} • {r.bulan ? NAMA_BULAN[r.bulan - 1] : '-'} {r.tahun}
        </span>
      ),
    },
    {
      key: 'nominal',
      label: 'Nominal & Metode',
      render: (r) => (
        <div>
          <p className="font-bold text-slate-900 tabular-nums">{formatRupiah(r.nominal)}</p>
          <p className="text-xs text-slate-500 uppercase">{r.metode}</p>
        </div>
      ),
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
            onClick={() => setKuitansiRow(r)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-[#EA580C] hover:bg-amber-100 text-xs font-semibold"
          >
            <Receipt className="w-3.5 h-3.5" />
            Kuitansi
          </button>
          <button
            type="button"
            onClick={() =>
              confirmToast({
                title: 'Hapus Pembayaran',
                message: `Hapus kuitansi ${r.no_kuitansi}?`,
                onConfirm: async () => {
                  await requestDelete(API_ENDPOINTS.PEMBAYARAN.DETAIL(r.id));
                  toast.success('Pembayaran dihapus');
                  fetchList(pagination.page, pagination.limit);
                },
              })
            }
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <Layout title="Pembayaran & Kuitansi">
      <PageHeader
        title="Pembayaran & Kuitansi Digital"
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Catat Pembayaran
          </button>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari no kuitansi atau nama siswa..."
        filters={
          <>
            <div className="w-40">
              <AppSelect options={BULAN_ALL_OPTIONS} value={bulan} onChange={(val) => setBulan(val)} />
            </div>
            <div className="w-48">
              <AppSelect options={jenjangMapelFilterOptions} value={jenjang} onChange={(val) => setJenjang(val)} />
            </div>
            <input type="number" value={tahun} onChange={(e) => setTahun(Number(e.target.value))} className="w-24 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white" />
          </>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Catat Pembayaran Baru" size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Siswa" required>
            <AsyncApiSelect
              endpoint={API_ENDPOINTS.SISWA.LIST}
              params={{ status: 'aktif' }}
              value={form.siswa_id}
              isClearable={false}
              placeholder="Cari nama atau NIS siswa..."
              mapOption={(s) => ({
                value: s.id,
                label: `${s.nama_siswa} (${formatRupiah(s.spp_nominal)})`,
                data: s,
              })}
              onChange={(val, s) =>
                setForm((f) => ({
                  ...f,
                  siswa_id: val,
                  nominal: s ? s.spp_nominal : f.nominal,
                }))
              }
            />
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Jenis Pembayaran" required>
              <AppSelect
                value={form.jenis_pembayaran}
                onChange={(val) => setForm((f) => ({ ...f, jenis_pembayaran: val }))}
                options={[
                  { value: 'spp', label: 'SPP Bulanan (Regular)' },
                  { value: 'per_pertemuan', label: 'Privat (Per Pertemuan / Datang)' },
                  { value: 'pendaftaran', label: 'Pendaftaran' },
                  { value: 'modul', label: 'Modul' },
                  { value: 'lainnya', label: 'Lainnya' },
                ]}
              />
            </FormField>
            <FormField label="Metode Pembayaran" required>
              <AppSelect
                value={form.metode}
                onChange={(val) => setForm((f) => ({ ...f, metode: val }))}
                options={[
                  { value: 'transfer', label: 'Transfer Bank' },
                  { value: 'tunai', label: 'Tunai' },
                  { value: 'qris', label: 'QRIS' },
                ]}
              />
            </FormField>
            <FormField label="Bulan">
              <AppSelect
                options={BULAN_OPTIONS}
                value={form.bulan}
                onChange={(val) => setForm((f) => ({ ...f, bulan: Number(val) }))}
              />
            </FormField>
            <FormField label="Tahun">
              <input type="number" className={inputClass} value={form.tahun} onChange={(e) => setForm((f) => ({ ...f, tahun: Number(e.target.value) }))} />
            </FormField>
            <FormField label="Nominal (Rp)" required>
              <input type="number" className={inputClass} value={form.nominal} onChange={(e) => setForm((f) => ({ ...f, nominal: e.target.value }))} required />
            </FormField>
            <FormField label="Tanggal Bayar" required>
              <AppDatePicker value={form.tanggal_bayar} onChange={(val) => setForm((f) => ({ ...f, tanggal_bayar: val }))} required />
            </FormField>
          </div>

          <FormField label="Keterangan">
            <input type="text" className={inputClass} value={form.keterangan} onChange={(e) => setForm((f) => ({ ...f, keterangan: e.target.value }))} />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">
              {saving ? 'Menyimpan...' : 'Simpan Pembayaran'}
            </button>
          </div>
        </form>
      </Modal>

      <KuitansiModal open={Boolean(kuitansiRow)} onClose={() => setKuitansiRow(null)} pembayaran={kuitansiRow} settings={settings} />
    </Layout>
  );
}
