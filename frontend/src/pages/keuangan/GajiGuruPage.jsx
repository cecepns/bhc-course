import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, CheckCircle2, Trash2, Printer, ShieldCheck, Wallet, Users, Clock } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect, AsyncApiSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { BULAN_OPTIONS } from '@/utils/options';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost } from '@/utils/request';
import { NAMA_BULAN, formatRupiah, formatTanggal } from '@/utils/format';
import { printSlipGaji } from '@/utils/printReport';

export function GajiGuruPage() {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [rekap, setRekap] = useState([]);
  const [loadingRekap, setLoadingRekap] = useState(true);

  const [komponenRows, setKomponenRows] = useState([]);
  const [kompPagination, setKompPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [kompModalOpen, setKompModalOpen] = useState(false);
  const [kompForm, setKompForm] = useState({
    guru_id: '',
    jenis: 'bonus',
    nominal: '',
    keterangan: '',
    tanggal: todayStr,
  });

  const [prosesModal, setProsesModal] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoadingRekap(true);
    try {
      const [rRes, kRes] = await Promise.all([
        requestGet(API_ENDPOINTS.GAJI.REKAP, { bulan, tahun }),
        requestGet(API_ENDPOINTS.GAJI.KOMPONEN, { bulan, tahun, page: 1, limit: 10 }),
      ]);
      setRekap(rRes.data || []);
      setKomponenRows(kRes.data || []);
      setKompPagination(kRes.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingRekap(false);
    }
  }, [bulan, tahun]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const summary = useMemo(() => {
    const totalHonor = rekap.reduce((acc, r) => acc + Number(r.gaji_bersih || 0), 0);
    const paidRows = rekap.filter((r) => r.status === 'dibayar');
    const totalPaid = paidRows.reduce((acc, r) => acc + Number(r.gaji_bersih || 0), 0);
    const pendingCount = rekap.length - paidRows.length;
    return { totalHonor, paidCount: paidRows.length, totalPaid, pendingCount };
  }, [rekap]);

  const tentorSelectOptions = useMemo(
    () =>
      rekap.map((r) => ({
        value: r.guru_id,
        label: `${r.nama_guru} (${r.nip || 'Tentor'})`,
      })),
    [rekap]
  );

  const openInputHonorModal = (row = null) => {
    if (row) {
      const hasRincian = Array.isArray(row.rincian_sesi) && row.rincian_sesi.length > 0 && row.skema_gaji === 'per_pertemuan';
      setProsesModal({
        ...row,
        bulan,
        tahun,
        useAutoRincian: hasRincian,
        tanggal_bayar: row.tanggal_bayar ? String(row.tanggal_bayar).slice(0, 10) : todayStr,
        catatan: row.catatan || `Honor Tentor ${NAMA_BULAN[bulan - 1]} ${tahun}`,
        isManualSelect: false,
      });
      return;
    }

    const first = rekap[0];
    const hasRincian = Array.isArray(first?.rincian_sesi) && first.rincian_sesi.length > 0 && first?.skema_gaji === 'per_pertemuan';
    setProsesModal({
      guru_id: first?.guru_id || '',
      nama_guru: first?.nama_guru || '',
      skema_gaji: first?.skema_gaji || 'per_pertemuan',
      jumlah_unit: first?.jumlah_unit ?? 0,
      tarif_unit: first?.tarif_unit ?? 35000,
      gaji_pokok: first?.gaji_pokok ?? 0,
      total_bonus: first?.total_bonus ?? 0,
      total_kasbon: first?.total_kasbon ?? 0,
      rincian_sesi: first?.rincian_sesi || [],
      useAutoRincian: hasRincian,
      bulan,
      tahun,
      tanggal_bayar: todayStr,
      catatan: `Honor Tentor ${NAMA_BULAN[bulan - 1]} ${tahun}`,
      isManualSelect: true,
    });
  };

  const handleSelectTentorInHonorModal = (guruId) => {
    const matched = rekap.find((r) => Number(r.guru_id) === Number(guruId));
    if (!matched) {
      setProsesModal((m) => ({ ...m, guru_id: guruId }));
      return;
    }
    const hasRincian = Array.isArray(matched.rincian_sesi) && matched.rincian_sesi.length > 0 && matched.skema_gaji === 'per_pertemuan';
    setProsesModal((m) => ({
      ...m,
      guru_id: matched.guru_id,
      nama_guru: matched.nama_guru,
      skema_gaji: matched.skema_gaji,
      jumlah_unit: Number(matched.jumlah_unit || 0),
      tarif_unit: Number(matched.tarif_unit || 0),
      gaji_pokok: Number(matched.gaji_pokok || 0),
      total_bonus: Number(matched.total_bonus || 0),
      total_kasbon: Number(matched.total_kasbon || 0),
      rincian_sesi: matched.rincian_sesi || [],
      useAutoRincian: hasRincian,
      tanggal_bayar: matched.tanggal_bayar ? String(matched.tanggal_bayar).slice(0, 10) : todayStr,
      catatan: matched.catatan || `Honor Tentor ${NAMA_BULAN[bulan - 1]} ${tahun}`,
    }));
  };

  const handleAddKomponen = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await requestPost(API_ENDPOINTS.GAJI.KOMPONEN, { ...kompForm, bulan, tahun });
      toast.success('Bonus / kasbon tentor dicatat');
      setKompModalOpen(false);
      setKompForm({
        guru_id: '',
        jenis: 'bonus',
        nominal: '',
        keterangan: '',
        tanggal: todayStr,
      });
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const honorPokokPreview = prosesModal
    ? prosesModal.useAutoRincian && Array.isArray(prosesModal.rincian_sesi) && prosesModal.rincian_sesi.length > 0
      ? prosesModal.rincian_sesi.reduce((acc, s) => acc + Number(s.honor_nominal || 0), 0)
      : Number(prosesModal.jumlah_unit || 0) * Number(prosesModal.tarif_unit || 0)
    : 0;
  const honorBersihPreview = prosesModal
    ? Math.max(0, honorPokokPreview + Number(prosesModal.total_bonus || 0) - Number(prosesModal.total_kasbon || 0))
    : 0;

  const handleProsesGaji = async (e) => {
    e.preventDefault();
    if (!prosesModal?.guru_id) {
      toast.error('Pilih tentor terlebih dahulu');
      return;
    }
    setSaving(true);
    try {
      await requestPost(API_ENDPOINTS.GAJI.PROSES, {
        ...prosesModal,
        gaji_pokok: honorPokokPreview,
      });
      toast.success(`Honor ${prosesModal.nama_guru || 'Tentor'} berhasil disimpan & dibayarkan`);
      setProsesModal(null);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const kompColumns = [
    { key: 'tanggal', label: 'Tanggal', render: (r) => formatTanggal(r.tanggal) },
    { key: 'nama_guru', label: 'Tentor / Guru', render: (r) => <span className="font-semibold">{r.nama_guru}</span> },
    { key: 'jenis', label: 'Jenis', render: (r) => <StatusBadge status={r.jenis} /> },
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
              title: 'Hapus Komponen Honor',
              message: `Hapus ${r.jenis} ${r.nama_guru}?`,
              onConfirm: async () => {
                await requestDelete(API_ENDPOINTS.GAJI.KOMPONEN_DETAIL(r.id));
                toast.success('Dihapus');
                loadAll();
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

  const [slipModal, setSlipModal] = useState(null);

  return (
    <Layout title="Honor Tentor">
      <PageHeader
        title="Honor Tentor & Gaji Pengajar"
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>Input & hitung honor mengajar per pertemuan/harian, bonus, dan potongan tentor</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-orange-800 text-[11px] font-bold">
              <ShieldCheck className="w-3 h-3" />
              Khusus Owner & Admin
            </span>
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <AppSelect options={BULAN_OPTIONS} value={bulan} onChange={(val) => setBulan(Number(val))} />
            </div>
            <input
              type="number"
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value))}
              className="w-24 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white"
            />
            <button
              type="button"
              onClick={() => setKompModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Bonus / Kasbon
            </button>
            <button
              type="button"
              onClick={() => openInputHonorModal(null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Input Honor Tentor
            </button>
          </div>
        }
      />

      {/* Ringkasan Honor Periode */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Total Honor ({NAMA_BULAN[bulan - 1]} {tahun})</p>
            <p className="text-xl font-extrabold text-[#EA580C] mt-1 tabular-nums">{formatRupiah(summary.totalHonor)}</p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-amber-50 text-[#EA580C] flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Sudah Dibayarkan</p>
            <p className="text-xl font-extrabold text-emerald-600 mt-1 tabular-nums">
              {summary.paidCount} Tentor <span className="text-xs font-semibold text-slate-400">({formatRupiah(summary.totalPaid)})</span>
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Belum Diproses</p>
            <p className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">{summary.pendingCount} Tentor</p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </span>
        </div>
      </div>

      {/* Rekap Tabel Kalkulasi */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Tentor / Guru</th>
                <th className="px-4 py-3">Skema & Tarif</th>
                <th className="px-4 py-3">Unit (Hari / Sesi)</th>
                <th className="px-4 py-3">Honor Pokok</th>
                <th className="px-4 py-3">Bonus (+)</th>
                <th className="px-4 py-3">Kasbon (-)</th>
                <th className="px-4 py-3">Honor Bersih</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loadingRekap ? (
                <tr>
                  <td colSpan={9} className="p-6 text-center text-slate-400">Menghitung rekap honor tentor...</td>
                </tr>
              ) : rekap.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">Belum ada data tentor aktif.</td>
                </tr>
              ) : (
                rekap.map((r) => (
                  <tr key={r.guru_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{r.nama_guru}</p>
                      <p className="text-xs text-slate-400 font-mono">{r.nip}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.skema_gaji} />
                      <p className="text-xs text-slate-500 mt-1 tabular-nums">{formatRupiah(r.tarif_unit)}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums font-semibold">
                      {r.jumlah_unit} {r.skema_gaji === 'harian' ? 'hari' : 'sesi'}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{formatRupiah(r.gaji_pokok)}</td>
                    <td className="px-4 py-3 tabular-nums text-emerald-600 font-semibold">+{formatRupiah(r.total_bonus)}</td>
                    <td className="px-4 py-3 tabular-nums text-rose-600 font-semibold">-{formatRupiah(r.total_kasbon)}</td>
                    <td className="px-4 py-3 tabular-nums font-extrabold text-[#EA580C]">{formatRupiah(r.gaji_bersih)}</td>
                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openInputHonorModal(r)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {r.status === 'dibayar' ? 'Edit / Update' : 'Input & Bayar'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daftar Bonus & Kasbon */}
      <h3 className="text-sm font-bold text-slate-800 mb-3">Catatan Bonus & Kasbon Tentor ({NAMA_BULAN[bulan - 1]} {tahun})</h3>
      <DataTable columns={kompColumns} data={komponenRows} loading={loadingRekap} pagination={kompPagination} />

      {/* Modal Tambah Bonus / Kasbon */}
      <Modal open={kompModalOpen} onClose={() => setKompModalOpen(false)} title="Input Bonus / Kasbon Tentor" size="sm">
        <form onSubmit={handleAddKomponen} className="space-y-4">
          <FormField label="Tentor / Guru" required>
            <AsyncApiSelect
              endpoint={API_ENDPOINTS.GURU.LIST}
              params={{ status: 'aktif' }}
              value={kompForm.guru_id}
              isClearable={false}
              placeholder="Cari nama atau NIP tentor..."
              mapOption={(g) => ({ value: g.id, label: `${g.nama} (${g.nip})`, data: g })}
              onChange={(val) => setKompForm((f) => ({ ...f, guru_id: val }))}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Jenis" required>
              <AppSelect
                value={kompForm.jenis}
                onChange={(val) => setKompForm((f) => ({ ...f, jenis: val }))}
                options={[
                  { value: 'bonus', label: 'Bonus (+)' },
                  { value: 'kasbon', label: 'Kasbon (-)' },
                  { value: 'potongan', label: 'Potongan (-)' },
                ]}
              />
            </FormField>
            <FormField label="Nominal (Rp)" required>
              <input type="number" className={inputClass} value={kompForm.nominal} onChange={(e) => setKompForm((f) => ({ ...f, nominal: e.target.value }))} required />
            </FormField>
          </div>
          <FormField label="Tanggal" required>
            <AppDatePicker value={kompForm.tanggal} onChange={(val) => setKompForm((f) => ({ ...f, tanggal: val }))} required />
          </FormField>
          <FormField label="Keterangan">
            <input type="text" className={inputClass} value={kompForm.keterangan} onChange={(e) => setKompForm((f) => ({ ...f, keterangan: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setKompModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>

      {/* Modal Input & Bayar Honor Tentor */}
      <Modal open={Boolean(prosesModal)} onClose={() => setProsesModal(null)} title="Input & Finalisasi Honor Tentor" size="lg">
        {prosesModal && (
          <form onSubmit={handleProsesGaji} className="space-y-4">
            {prosesModal.isManualSelect ? (
              <FormField label="Pilih Tentor / Guru" required>
                <AppSelect
                  options={tentorSelectOptions}
                  value={prosesModal.guru_id}
                  onChange={handleSelectTentorInHonorModal}
                  placeholder="Pilih tentor..."
                />
              </FormField>
            ) : (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-sm flex items-center justify-between">
                <div>
                  <strong className="text-slate-900">{prosesModal.nama_guru}</strong>
                  <span className="text-xs text-slate-500 ml-2">
                    ({NAMA_BULAN[(prosesModal.bulan || bulan) - 1]} {prosesModal.tahun || tahun})
                  </span>
                </div>
                <StatusBadge status={prosesModal.skema_gaji} />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Skema Honor">
                <AppSelect
                  value={prosesModal.skema_gaji}
                  onChange={(val) => setProsesModal((m) => ({ ...m, skema_gaji: val, useAutoRincian: false }))}
                  options={[
                    { value: 'per_pertemuan', label: 'Per Pertemuan / Sesi' },
                    { value: 'harian', label: 'Harian' },
                  ]}
                  isSearchable={false}
                />
              </FormField>
              <FormField label="Tanggal Bayar">
                <AppDatePicker
                  value={prosesModal.tanggal_bayar || todayStr}
                  onChange={(val) => setProsesModal((m) => ({ ...m, tanggal_bayar: val }))}
                />
              </FormField>
              <FormField label={prosesModal.skema_gaji === 'harian' ? 'Jumlah Hari Hadir' : 'Jumlah Pertemuan / Sesi'}>
                <input
                  type="number"
                  min="0"
                  className={inputClass}
                  value={prosesModal.jumlah_unit}
                  onChange={(e) => setProsesModal((m) => ({ ...m, jumlah_unit: Number(e.target.value), useAutoRincian: false }))}
                />
              </FormField>
              <FormField label="Tarif Default per Unit (Rp)">
                <input
                  type="number"
                  min="0"
                  className={inputClass}
                  value={prosesModal.tarif_unit}
                  onChange={(e) => setProsesModal((m) => ({ ...m, tarif_unit: Number(e.target.value), useAutoRincian: false }))}
                />
              </FormField>
              <FormField label="Tambahan Bonus / Tunjangan (Rp)">
                <input
                  type="number"
                  min="0"
                  className={inputClass}
                  value={prosesModal.total_bonus}
                  onChange={(e) => setProsesModal((m) => ({ ...m, total_bonus: Number(e.target.value) }))}
                />
              </FormField>
              <FormField label="Potongan / Kasbon (Rp)">
                <input
                  type="number"
                  min="0"
                  className={inputClass}
                  value={prosesModal.total_kasbon}
                  onChange={(e) => setProsesModal((m) => ({ ...m, total_kasbon: Number(e.target.value) }))}
                />
              </FormField>
            </div>

            {Array.isArray(prosesModal.rincian_sesi) && prosesModal.rincian_sesi.length > 0 && (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-3.5 py-2 flex items-center justify-between border-b border-slate-200">
                  <span className="text-xs font-bold text-slate-700">
                    Rincian Sesi Mengajar ({prosesModal.rincian_sesi.length} Pertemuan)
                  </span>
                  <span className="text-xs font-bold text-[#EA580C] tabular-nums">
                    Total Sesi: {formatRupiah(prosesModal.rincian_sesi.reduce((a, s) => a + Number(s.honor_nominal || 0), 0))}
                  </span>
                </div>
                <div className="max-h-52 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50/80 sticky top-0 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2">No</th>
                        <th className="px-3 py-2">Hari</th>
                        <th className="px-3 py-2">Tanggal</th>
                        <th className="px-3 py-2 text-right">Jumlah</th>
                        <th className="px-3 py-2">Keterangan (Kelas)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {prosesModal.rincian_sesi.map((s, idx) => (
                        <tr
                          key={s.id || idx}
                          className={s.status_sesi === 'siswa_tidak_hadir' ? 'bg-rose-50 text-rose-700 font-semibold' : ''}
                        >
                          <td className="px-3 py-1.5 tabular-nums">{idx + 1}</td>
                          <td className="px-3 py-1.5">{s.hari}</td>
                          <td className="px-3 py-1.5 tabular-nums">{formatTanggal(s.tanggal)}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums font-semibold">
                            {formatRupiah(s.honor_nominal)}
                          </td>
                          <td className="px-3 py-1.5">{s.keterangan}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <FormField label="Catatan Slip Honor">
              <input
                type="text"
                className={inputClass}
                value={prosesModal.catatan || ''}
                onChange={(e) => setProsesModal((m) => ({ ...m, catatan: e.target.value }))}
              />
            </FormField>
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-100 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  {prosesModal.useAutoRincian
                    ? `Honor Mengajar (${prosesModal.rincian_sesi?.length || prosesModal.jumlah_unit} sesi terhitung otomatis)`
                    : `Honor Pokok (${prosesModal.jumlah_unit} × ${formatRupiah(prosesModal.tarif_unit)})`}
                </span>
                <span className="font-semibold tabular-nums">{formatRupiah(honorPokokPreview)}</span>
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-amber-200/70">
                <span className="text-sm font-bold text-slate-800">Total Honor Bersih Dibayarkan</span>
                <span className="text-lg font-extrabold text-[#EA580C] tabular-nums">
                  {formatRupiah(honorBersihPreview)}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setProsesModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold">
                {saving ? 'Menyimpan...' : 'Simpan & Bayar Honor'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </Layout>
  );
}

export function RegisterGajiPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [slipModal, setSlipModal] = useState(null);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      try {
        const res = await requestGet(API_ENDPOINTS.GAJI.REGISTER, { page, limit, search: debouncedSearch });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch]);

  const columns = [
    { key: 'no_slip', label: 'No. Slip', render: (r) => <span className="font-mono font-bold text-xs">{r.no_slip}</span> },
    { key: 'nama_guru', label: 'Tentor / Guru', render: (r) => <span className="font-semibold">{r.nama_guru}</span> },
    { key: 'periode', label: 'Periode', render: (r) => `${NAMA_BULAN[r.bulan - 1]} ${r.tahun}` },
    { key: 'skema_gaji', label: 'Skema', render: (r) => <StatusBadge status={r.skema_gaji} /> },
    { key: 'gaji_bersih', label: 'Honor Bersih', render: (r) => <span className="font-bold text-[#EA580C] tabular-nums">{formatRupiah(r.gaji_bersih)}</span> },
    { key: 'tanggal_bayar', label: 'Tgl Bayar', render: (r) => formatTanggal(r.tanggal_bayar) },
    {
      key: 'aksi',
      label: 'Slip',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (r) => (
        <button
          type="button"
          onClick={() => setSlipModal(r)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
        >
          <Printer className="w-3.5 h-3.5" />
          Slip Honor
        </button>
      ),
    },
  ];

  return (
    <Layout title="Riwayat Honor Tentor">
      <PageHeader
        title="Riwayat Pembayaran Honor Tentor"
        subtitle="Daftar slip honor tentor yang telah diproses (Khusus Owner & Admin)"
      />
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari no slip atau nama tentor..."
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal
        open={Boolean(slipModal)}
        onClose={() => setSlipModal(null)}
        title="Slip Honor Tentor Digital"
        size="lg"
        footer={
          <button type="button" onClick={() => printSlipGaji(slipModal)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold no-print">
            <Printer className="w-4 h-4" />
            Cetak / Simpan PDF
          </button>
        }
      >
        {slipModal && (
          <div className="border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-dashed border-slate-200 pb-4">
              <div>
                <h4 className="font-bold text-slate-900">BHC COURSE</h4>
                <p className="text-xs text-slate-500">Slip Honor Tentor • {NAMA_BULAN[slipModal.bulan - 1]} {slipModal.tahun}</p>
              </div>
              <span className="font-mono text-xs font-bold text-slate-600">{slipModal.no_slip}</span>
            </div>
            <div className="grid grid-cols-2 gap-y-2 text-sm">
              <span className="text-slate-500">Nama Tentor</span>
              <span className="font-semibold text-right">{slipModal.nama_guru}</span>
              <span className="text-slate-500">Skema</span>
              <span className="font-medium text-right uppercase">{slipModal.skema_gaji} ({slipModal.jumlah_unit} {slipModal.skema_gaji === 'harian' ? 'hari' : 'sesi'})</span>
              <span className="text-slate-500">Honor Mengajar Pokok</span>
              <span className="font-medium text-right tabular-nums">{formatRupiah(slipModal.gaji_pokok)}</span>
              <span className="text-slate-500">Bonus</span>
              <span className="font-medium text-emerald-600 text-right tabular-nums">+{formatRupiah(slipModal.total_bonus)}</span>
              <span className="text-slate-500">Kasbon / Potongan</span>
              <span className="font-medium text-rose-600 text-right tabular-nums">-{formatRupiah(slipModal.total_kasbon)}</span>
            </div>

            {Array.isArray(slipModal.rincian_sesi) && slipModal.rincian_sesi.length > 0 && (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 border-b border-slate-200">
                  Rincian Kelas &amp; Tanggal Mengajar ({slipModal.rincian_sesi.length} Sesi)
                </div>
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50/80 sticky top-0 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2">No</th>
                        <th className="px-3 py-2">Hari</th>
                        <th className="px-3 py-2">Tanggal</th>
                        <th className="px-3 py-2 text-right">Jumlah</th>
                        <th className="px-3 py-2">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {slipModal.rincian_sesi.map((s, idx) => (
                        <tr
                          key={s.id || idx}
                          className={s.status_sesi === 'siswa_tidak_hadir' ? 'bg-rose-50 text-rose-700 font-semibold' : ''}
                        >
                          <td className="px-3 py-1.5 tabular-nums">{idx + 1}</td>
                          <td className="px-3 py-1.5">{s.hari}</td>
                          <td className="px-3 py-1.5 tabular-nums">{formatTanggal(s.tanggal)}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums font-semibold">{formatRupiah(s.honor_nominal)}</td>
                          <td className="px-3 py-1.5">{s.keterangan}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-dashed border-slate-200 flex items-center justify-between">
              <span className="font-bold text-slate-900">Honor Bersih Diterima</span>
              <span className="text-lg font-extrabold text-[#EA580C] tabular-nums">{formatRupiah(slipModal.gaji_bersih)}</span>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
}
