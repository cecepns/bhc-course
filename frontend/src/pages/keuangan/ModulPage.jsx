import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, ArrowUpDown, CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect, AsyncApiSelect } from '@/components/AppSelect';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { formatRupiah, formatTanggal } from '@/utils/format';

export function ModulPage() {
  const [tab, setTab] = useState('stok'); // 'stok' | 'transaksi'
  const [moduls, setModuls] = useState([]);
  const [modPag, setModPag] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loadingMod, setLoadingMod] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);

  const [trxRows, setTrxRows] = useState([]);
  const [trxPag, setTrxPag] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loadingTrx, setLoadingTrx] = useState(true);

  const [siswaList, setSiswaList] = useState([]);
  const [modulModal, setModulModal] = useState(false);
  const [editingModul, setEditingModul] = useState(null);
  const [modForm, setModForm] = useState({
    kode_modul: '',
    nama_modul: '',
    kategori: 'baca',
    stok: 10,
    stok_minimum: 5,
    harga_beli: 15000,
    harga_jual: 25000,
    satuan: 'eks',
  });

  const [trxModal, setTrxModal] = useState(false);
  const [trxForm, setTrxForm] = useState({
    modul_id: '',
    siswa_id: '',
    jenis: 'keluar',
    jumlah: 1,
    status_bayar: 'lunas',
    tanggal: new Date().toISOString().slice(0, 10),
    keterangan: '',
  });
  const [saving, setSaving] = useState(false);

  const fetchModuls = useCallback(
    async (page = 1, limit = modPag.limit) => {
      setLoadingMod(true);
      try {
        const res = await requestGet(API_ENDPOINTS.MODUL.LIST, { page, limit, search: debouncedSearch });
        setModuls(res.data || []);
        setModPag(res.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoadingMod(false);
      }
    },
    [debouncedSearch, modPag.limit]
  );

  const fetchTrx = useCallback(
    async (page = 1, limit = trxPag.limit) => {
      setLoadingTrx(true);
      try {
        const res = await requestGet(API_ENDPOINTS.MODUL.TRANSAKSI, { page, limit, search: debouncedSearch });
        setTrxRows(res.data || []);
        setTrxPag(res.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoadingTrx(false);
      }
    },
    [debouncedSearch, trxPag.limit]
  );

  useEffect(() => {
    requestGet(API_ENDPOINTS.SISWA.LIST, { limit: 100, status: 'aktif' })
      .then((res) => setSiswaList(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchModuls(1, modPag.limit);
    fetchTrx(1, trxPag.limit);
  }, [debouncedSearch]);

  const handleSaveModul = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingModul) {
        await requestPut(API_ENDPOINTS.MODUL.DETAIL(editingModul.id), modForm);
        toast.success('Data modul diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.MODUL.LIST, modForm);
        toast.success('Modul baru ditambahkan');
      }
      setModulModal(false);
      fetchModuls(modPag.page, modPag.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTrx = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await requestPost(API_ENDPOINTS.MODUL.TRANSAKSI, trxForm);
      toast.success('Transaksi stok modul dicatat');
      setTrxModal(false);
      fetchModuls(modPag.page, modPag.limit);
      fetchTrx(1, trxPag.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const modColumns = [
    {
      key: 'nama_modul',
      label: 'Modul / Bahan Ajar',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_modul}</p>
          <p className="text-xs text-slate-400 font-mono">{r.kode_modul}</p>
        </div>
      ),
    },
    { key: 'kategori', label: 'Kategori', render: (r) => <StatusBadge status={r.kategori} /> },
    {
      key: 'stok',
      label: 'Stok Tersedia',
      render: (r) => {
        const low = Number(r.stok) <= Number(r.stok_minimum);
        return (
          <span className={`font-extrabold tabular-nums ${low ? 'text-rose-600' : 'text-emerald-700'}`}>
            {r.stok} {r.satuan} {low ? '(Menipis)' : ''}
          </span>
        );
      },
    },
    { key: 'harga_beli', label: 'Harga Beli', render: (r) => <span className="tabular-nums">{formatRupiah(r.harga_beli)}</span> },
    { key: 'harga_jual', label: 'Harga Jual', render: (r) => <span className="font-semibold tabular-nums">{formatRupiah(r.harga_jual)}</span> },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setEditingModul(r);
              setModForm(r);
              setModulModal(true);
            }}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#EA580C] hover:bg-amber-50"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              confirmToast({
                title: 'Hapus Modul',
                message: `Hapus ${r.nama_modul}?`,
                onConfirm: async () => {
                  await requestDelete(API_ENDPOINTS.MODUL.DETAIL(r.id));
                  toast.success('Modul dihapus');
                  fetchModuls(modPag.page, modPag.limit);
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

  const trxColumns = [
    { key: 'tanggal', label: 'Tanggal', render: (r) => formatTanggal(r.tanggal) },
    { key: 'nama_modul', label: 'Modul', render: (r) => <span className="font-semibold">{r.nama_modul}</span> },
    { key: 'jenis', label: 'Arus', render: (r) => <StatusBadge status={r.jenis} label={r.jenis === 'masuk' ? 'Stok Masuk' : 'Stok Keluar'} /> },
    { key: 'jumlah', label: 'Jumlah', render: (r) => <span className="font-bold tabular-nums">{r.jumlah}</span> },
    { key: 'nama_siswa', label: 'Siswa', render: (r) => r.nama_siswa || '-' },
    { key: 'total_harga', label: 'Total', render: (r) => <span className="font-semibold tabular-nums">{formatRupiah(r.total_harga)}</span> },
    { key: 'status_bayar', label: 'Pembayaran', render: (r) => <StatusBadge status={r.status_bayar} /> },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (r) =>
        r.status_bayar === 'piutang' && (
          <button
            type="button"
            onClick={async () => {
              await requestPut(API_ENDPOINTS.MODUL.LUNASI(r.id));
              toast.success('Piutang modul dilunasi');
              fetchTrx(trxPag.page, trxPag.limit);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Lunasi
          </button>
        ),
    },
  ];

  return (
    <Layout title="Inventaris Modul & Piutang">
      <PageHeader
        title="Stok Modul / Bahan Ajar & Piutang"
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTrxModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold"
            >
              <ArrowUpDown className="w-4 h-4" />
              Catat Masuk / Keluar
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingModul(null);
                setModForm({ kode_modul: '', nama_modul: '', kategori: 'baca', stok: 10, stok_minimum: 5, harga_beli: 15000, harga_jual: 25000, satuan: 'eks' });
                setModulModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Tambah Modul
            </button>
          </div>
        }
      />

      <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200 mb-5">
        <button
          type="button"
          onClick={() => setTab('stok')}
          className={`px-4 py-1.5 rounded-lg text-sm font-semibold ${tab === 'stok' ? 'bg-[#EA580C] text-white' : 'text-slate-600'}`}
        >
          Stok Modul ({modPag.total})
        </button>
        <button
          type="button"
          onClick={() => setTab('transaksi')}
          className={`px-4 py-1.5 rounded-lg text-sm font-semibold ${tab === 'transaksi' ? 'bg-[#EA580C] text-white' : 'text-slate-600'}`}
        >
          Riwayat Keluar/Masuk & Piutang
        </button>
      </div>

      {tab === 'stok' ? (
        <DataTable
          columns={modColumns}
          data={moduls}
          loading={loadingMod}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Cari nama atau kode modul..."
          pagination={modPag}
          onPageChange={(p) => fetchModuls(p, modPag.limit)}
          onLimitChange={(l) => fetchModuls(1, l)}
        />
      ) : (
        <DataTable
          columns={trxColumns}
          data={trxRows}
          loading={loadingTrx}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Cari modul atau siswa..."
          pagination={trxPag}
          onPageChange={(p) => fetchTrx(p, trxPag.limit)}
          onLimitChange={(l) => fetchTrx(1, l)}
        />
      )}

      {/* Modal Tambah/Edit Modul */}
      <Modal open={modulModal} onClose={() => setModulModal(false)} title={editingModul ? 'Edit Modul' : 'Tambah Modul Baru'} size="md">
        <form onSubmit={handleSaveModul} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Kode Modul" required>
              <input type="text" className={inputClass} value={modForm.kode_modul} onChange={(e) => setModForm((f) => ({ ...f, kode_modul: e.target.value }))} disabled={Boolean(editingModul)} required />
            </FormField>
            <FormField label="Kategori" required>
              <AppSelect
                value={modForm.kategori}
                onChange={(val) => setModForm((f) => ({ ...f, kategori: val }))}
                options={[
                  { value: 'baca', label: 'Baca (AHE)' },
                  { value: 'bimbel', label: 'Bimbel' },
                  { value: 'atk', label: 'ATK / Reward' },
                ]}
              />
            </FormField>
          </div>
          <FormField label="Nama Modul / Bahan Ajar" required>
            <input type="text" className={inputClass} value={modForm.nama_modul} onChange={(e) => setModForm((f) => ({ ...f, nama_modul: e.target.value }))} required />
          </FormField>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <FormField label="Stok Awal">
              <input type="number" className={inputClass} value={modForm.stok} onChange={(e) => setModForm((f) => ({ ...f, stok: e.target.value }))} />
            </FormField>
            <FormField label="Stok Min">
              <input type="number" className={inputClass} value={modForm.stok_minimum} onChange={(e) => setModForm((f) => ({ ...f, stok_minimum: e.target.value }))} />
            </FormField>
            <FormField label="Harga Beli">
              <input type="number" className={inputClass} value={modForm.harga_beli} onChange={(e) => setModForm((f) => ({ ...f, harga_beli: e.target.value }))} />
            </FormField>
            <FormField label="Harga Jual">
              <input type="number" className={inputClass} value={modForm.harga_jual} onChange={(e) => setModForm((f) => ({ ...f, harga_jual: e.target.value }))} />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModulModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>

      {/* Modal Transaksi Stok */}
      <Modal open={trxModal} onClose={() => setTrxModal(false)} title="Catat Transaksi Stok Modul" size="md">
        <form onSubmit={handleSaveTrx} className="space-y-4">
          <FormField label="Pilih Modul" required>
            <AsyncApiSelect
              endpoint={API_ENDPOINTS.MODUL.LIST}
              value={trxForm.modul_id}
              isClearable={false}
              placeholder="Cari nama atau kode modul..."
              mapOption={(m) => ({ value: m.id, label: `${m.nama_modul} (Stok: ${m.stok})`, data: m })}
              onChange={(val) => setTrxForm((f) => ({ ...f, modul_id: val }))}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Jenis Transaksi" required>
              <AppSelect
                value={trxForm.jenis}
                onChange={(val) => setTrxForm((f) => ({ ...f, jenis: val }))}
                options={[
                  { value: 'keluar', label: 'Keluar (Ke Siswa)' },
                  { value: 'masuk', label: 'Masuk (Restock)' },
                ]}
              />
            </FormField>
            <FormField label="Jumlah" required>
              <input type="number" min={1} className={inputClass} value={trxForm.jumlah} onChange={(e) => setTrxForm((f) => ({ ...f, jumlah: e.target.value }))} required />
            </FormField>
          </div>
          {trxForm.jenis === 'keluar' && (
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Siswa Penerima">
                <AsyncApiSelect
                  endpoint={API_ENDPOINTS.SISWA.LIST}
                  params={{ status: 'aktif' }}
                  value={trxForm.siswa_id}
                  placeholder="Cari siswa (opsional)..."
                  mapOption={(s) => ({ value: s.id, label: `${s.nama_siswa} (${s.nis})`, data: s })}
                  onChange={(val) => setTrxForm((f) => ({ ...f, siswa_id: val }))}
                />
              </FormField>
              <FormField label="Status Pembayaran">
                <AppSelect
                  value={trxForm.status_bayar}
                  onChange={(val) => setTrxForm((f) => ({ ...f, status_bayar: val }))}
                  options={[
                    { value: 'lunas', label: 'Lunas' },
                    { value: 'piutang', label: 'Piutang (Belum Bayar)' },
                  ]}
                />
              </FormField>
            </div>
          )}
          <FormField label="Keterangan">
            <input type="text" className={inputClass} value={trxForm.keterangan} onChange={(e) => setTrxForm((f) => ({ ...f, keterangan: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTrxModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">{saving ? 'Menyimpan...' : 'Simpan Transaksi'}</button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
