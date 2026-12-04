import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, FileText, Printer, MessageCircle, Trash2, SlidersHorizontal, X } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect, AsyncApiSelect } from '@/components/AppSelect';
import { BULAN_OPTIONS } from '@/utils/options';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost } from '@/utils/request';
import { NAMA_BULAN, buildWhatsAppUrl } from '@/utils/format';
import { printMonthlyReport } from '@/utils/printReport';

const DEFAULT_KRITERIA = [
  { kriteria: 'Kelancaran Membaca / Berhitung', nilai: 4 },
  { kriteria: 'Pemahaman Materi', nilai: 4 },
  { kriteria: 'Konsentrasi Belajar', nilai: 4 },
  { kriteria: 'Kemandirian', nilai: 4 },
  { kriteria: 'Sikap & Antusiasme', nilai: 5 },
];

function getDetailItems(row) {
  if (Array.isArray(row?.detail_nilai) && row.detail_nilai.length > 0) {
    return row.detail_nilai;
  }
  return [
    { kriteria: 'Kelancaran Membaca / Berhitung', nilai: Number(row?.nilai_membaca || 4) },
    { kriteria: 'Pemahaman Materi', nilai: Number(row?.nilai_pemahaman || 4) },
    { kriteria: 'Konsentrasi Belajar', nilai: Number(row?.nilai_konsentrasi || 4) },
    { kriteria: 'Kemandirian', nilai: Number(row?.nilai_kemandirian || 4) },
    { kriteria: 'Sikap & Antusiasme', nilai: Number(row?.nilai_sikap || 5) },
  ];
}

export function PerkembanganPage() {
  const { user } = useAuth();
  const now = new Date();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());

  const [modalOpen, setModalOpen] = useState(false);
  const [previewRow, setPreviewRow] = useState(null);
  const [saving, setSaving] = useState(false);

  const [kriteriaModal, setKriteriaModal] = useState(false);
  const [selectedProgramId, setSelectedProgramId] = useState('');
  const [programKriteria, setProgramKriteria] = useState([]);
  const [savingKriteria, setSavingKriteria] = useState(false);

  const [form, setForm] = useState({
    siswa_id: '',
    guru_id: user?.guru_id || '',
    bulan: now.getMonth() + 1,
    tahun: now.getFullYear(),
    capaian_level: '',
    detail_nilai: DEFAULT_KRITERIA,
    catatan_perkembangan: '',
    rekomendasi_ortu: '',
  });

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      try {
        const res = await requestGet(API_ENDPOINTS.PERKEMBANGAN.LIST, {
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

  const handleSelectSiswa = async (siswaId, siswaObj) => {
    setForm((f) => ({ ...f, siswa_id: siswaId }));
    if (siswaObj?.program_id) {
      try {
        const res = await requestGet(API_ENDPOINTS.PERKEMBANGAN.KRITERIA, {
          program_id: siswaObj.program_id,
          status: 'aktif',
          limit: 50,
        });
        const items = (res.data || []).map((k) => ({ kriteria: k.nama_kriteria, nilai: 4 }));
        if (items.length > 0) {
          setForm((f) => ({ ...f, siswa_id: siswaId, detail_nilai: items }));
        }
      } catch {
        // Keep current criteria
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await requestPost(API_ENDPOINTS.PERKEMBANGAN.LIST, form);
      toast.success('Monthly report siswa tersimpan');
      setModalOpen(false);
      fetchList(1, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const loadKriteriaProgram = async (progId) => {
    setSelectedProgramId(progId);
    if (!progId) {
      setProgramKriteria([]);
      return;
    }
    try {
      const res = await requestGet(API_ENDPOINTS.PERKEMBANGAN.KRITERIA, { program_id: progId, limit: 50 });
      setProgramKriteria((res.data || []).map((k) => k.nama_kriteria));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSaveKriteriaBatch = async (e) => {
    e.preventDefault();
    if (!selectedProgramId) {
      toast.error('Pilih program terlebih dahulu');
      return;
    }
    setSavingKriteria(true);
    try {
      await requestPost(API_ENDPOINTS.PERKEMBANGAN.KRITERIA_BATCH, {
        program_id: selectedProgramId,
        items: programKriteria.filter((k) => k.trim()),
      });
      toast.success('Kriteria penilaian program disimpan');
      setKriteriaModal(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingKriteria(false);
    }
  };

  const columns = [
    {
      key: 'nama_siswa',
      label: 'Siswa',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_siswa}</p>
          <p className="text-xs text-slate-500">{r.nama_program}</p>
        </div>
      ),
    },
    {
      key: 'periode',
      label: 'Periode',
      render: (r) => (
        <span className="font-medium text-slate-700">
          {NAMA_BULAN[r.bulan - 1]} {r.tahun}
        </span>
      ),
    },
    { key: 'capaian_level', label: 'Capaian Level / Materi' },
    { key: 'nama_guru', label: 'Guru Penilai' },
    {
      key: 'rata',
      label: 'Skor Rata-rata',
      render: (r) => {
        const items = getDetailItems(r);
        const total = items.reduce((acc, it) => acc + Number(it.nilai || 0), 0);
        const avg = (total / Math.max(1, items.length)).toFixed(1);
        return <span className="font-extrabold text-[#EA580C] tabular-nums">{avg} / 5.0</span>;
      },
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
            onClick={() => setPreviewRow(r)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-[#EA580C] hover:bg-amber-100 text-xs font-semibold"
          >
            <FileText className="w-3.5 h-3.5" />
            Lihat Rapor
          </button>
          <button
            type="button"
            onClick={() =>
              confirmToast({
                title: 'Hapus Rapor',
                message: `Hapus laporan bulanan ${r.nama_siswa}?`,
                onConfirm: async () => {
                  await requestDelete(API_ENDPOINTS.PERKEMBANGAN.DETAIL(r.id));
                  toast.success('Laporan dihapus');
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
    <Layout title="Monthly Report Perkembangan Siswa">
      <PageHeader
        title="Monthly Report Perkembangan Siswa"
        subtitle="Kriteria penilaian dapat disesuaikan per program dan tingkat belajar"
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setKriteriaModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Kelola Kriteria Program
            </button>
            <button
              type="button"
              onClick={() => {
                setForm({
                  siswa_id: '',
                  guru_id: user?.guru_id || '',
                  bulan,
                  tahun,
                  capaian_level: '',
                  detail_nilai: DEFAULT_KRITERIA.map((d) => ({ ...d })),
                  catatan_perkembangan: '',
                  rekomendasi_ortu: '',
                });
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Buat Monthly Report
            </button>
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama siswa, level, guru..."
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

      {/* Modal Input Rapor Bulanan */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Input Monthly Report Siswa" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Siswa" required>
              <AsyncApiSelect
                endpoint={API_ENDPOINTS.SISWA.LIST}
                params={{ status: 'aktif' }}
                value={form.siswa_id}
                isClearable={false}
                placeholder="Cari nama siswa..."
                mapOption={(s) => ({
                  value: s.id,
                  label: `${s.nama_siswa} (${s.nama_program || s.nis})`,
                  data: s,
                })}
                onChange={handleSelectSiswa}
              />
            </FormField>
            <FormField label="Guru Penilai" required>
              <AsyncApiSelect
                endpoint={API_ENDPOINTS.GURU.LIST}
                params={{ status: 'aktif' }}
                value={form.guru_id}
                isClearable={false}
                isDisabled={user?.role === 'guru' && Boolean(user?.guru_id)}
                placeholder="Cari guru..."
                mapOption={(g) => ({ value: g.id, label: g.nama, data: g })}
                onChange={(val) => setForm((f) => ({ ...f, guru_id: val }))}
              />
            </FormField>
          </div>

          <FormField label="Capaian Level / Materi Bulan Ini" required>
            <input
              type="text"
              placeholder="Cth: AHE Level 2 - Modul B (Lancar Suku Kata Terbuka)"
              className={inputClass}
              value={form.capaian_level}
              onChange={(e) => setForm((f) => ({ ...f, capaian_level: e.target.value }))}
              required
            />
          </FormField>

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase">Kriteria Penilaian (Dapat Diubah)</span>
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    detail_nilai: [...f.detail_nilai, { kriteria: '', nilai: 4 }],
                  }))
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Kriteria
              </button>
            </div>
            <div className="space-y-2">
              {form.detail_nilai.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Nama kriteria penilaian..."
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                    value={item.kriteria}
                    onChange={(e) => {
                      const next = [...form.detail_nilai];
                      next[idx].kriteria = e.target.value;
                      setForm((f) => ({ ...f, detail_nilai: next }));
                    }}
                    required
                  />
                  <div className="w-24 shrink-0">
                    <AppSelect
                      value={item.nilai}
                      isSearchable={false}
                      onChange={(val) => {
                        const next = [...form.detail_nilai];
                        next[idx].nilai = Number(val);
                        setForm((f) => ({ ...f, detail_nilai: next }));
                      }}
                      options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: `${n} / 5` }))}
                    />
                  </div>
                  {form.detail_nilai.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          detail_nilai: f.detail_nilai.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <FormField label="Catatan Perkembangan Anak" required>
            <textarea
              rows={3}
              className={inputClass}
              value={form.catatan_perkembangan}
              onChange={(e) => setForm((f) => ({ ...f, catatan_perkembangan: e.target.value }))}
              required
            />
          </FormField>

          <FormField label="Rekomendasi Latihan di Rumah untuk Orang Tua">
            <textarea
              rows={2}
              className={inputClass}
              value={form.rekomendasi_ortu}
              onChange={(e) => setForm((f) => ({ ...f, rekomendasi_ortu: e.target.value }))}
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">
              {saving ? 'Menyimpan...' : 'Simpan Rapor'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Kelola Kriteria per Program */}
      <Modal open={kriteriaModal} onClose={() => setKriteriaModal(false)} title="Atur Kriteria Penilaian per Program" size="md">
        <form onSubmit={handleSaveKriteriaBatch} className="space-y-4">
          <FormField label="Pilih Program Belajar" required>
            <AsyncApiSelect
              endpoint={API_ENDPOINTS.PROGRAM.LIST}
              params={{ status: 'aktif' }}
              value={selectedProgramId}
              isClearable={false}
              placeholder="Pilih program..."
              mapOption={(p) => ({ value: p.id, label: p.nama_program, data: p })}
              onChange={(val) => loadKriteriaProgram(val)}
            />
          </FormField>

          {selectedProgramId && (
            <div className="space-y-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-600 uppercase">Daftar Kriteria</span>
                <button
                  type="button"
                  onClick={() => setProgramKriteria((prev) => [...prev, ''])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Kriteria
                </button>
              </div>
              {programKriteria.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada kriteria. Klik Tambah Kriteria.</p>
              ) : (
                programKriteria.map((nama, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-400 w-5">{idx + 1}.</span>
                    <input
                      type="text"
                      className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white"
                      value={nama}
                      onChange={(e) => {
                        const next = [...programKriteria];
                        next[idx] = e.target.value;
                        setProgramKriteria(next);
                      }}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setProgramKriteria((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setKriteriaModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">
              Batal
            </button>
            <button type="submit" disabled={savingKriteria || !selectedProgramId} className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold disabled:opacity-60">
              {savingKriteria ? 'Menyimpan...' : 'Simpan Kriteria Program'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Preview Monthly Report Card */}
      <Modal
        open={Boolean(previewRow)}
        onClose={() => setPreviewRow(null)}
        title="Monthly Report Perkembangan Siswa"
        size="lg"
        footer={
          previewRow && (
            <>
              <button
                type="button"
                onClick={() => printMonthlyReport(previewRow)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 no-print"
              >
                <Printer className="w-4 h-4" />
                Cetak / Simpan PDF
              </button>
              {previewRow.no_hp_ortu && (
                <a
                  href={buildWhatsAppUrl(
                    previewRow.no_hp_ortu,
                    `Assalamu’alaikum Ayah/Bunda 🙏\n\nBerikut ringkasan Monthly Report perkembangan belajar Ananda *${previewRow.nama_siswa}* bulan *${NAMA_BULAN[previewRow.bulan - 1]} ${previewRow.tahun}* di BHC COURSE:\n\n📘 Capaian: ${previewRow.capaian_level}\n📝 Catatan Guru: ${previewRow.catatan_perkembangan}\n💡 Rekomendasi: ${previewRow.rekomendasi_ortu || '-'}\n\nLaporan lengkap dapat dilihat langsung di Portal Orang Tua. Terima kasih 🌟`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold no-print"
                >
                  <MessageCircle className="w-4 h-4" />
                  Bagikan ke WA Ortu
                </a>
              )}
            </>
          )
        }
      >
        {previewRow && (
          <div className="border border-slate-200 rounded-2xl p-6 space-y-5 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <img src="/logo.png" alt="Logo BHC COURSE" className="w-12 h-12 rounded-xl object-contain bg-white shrink-0" />
                <div>
                  <h4 className="font-extrabold text-slate-900">BHC COURSE</h4>
                  <p className="text-xs text-slate-500">
                    Laporan Perkembangan Bulanan • {NAMA_BULAN[previewRow.bulan - 1]} {previewRow.tahun}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-slate-900">{previewRow.nama_siswa}</p>
                <p className="text-xs text-slate-500">{previewRow.nama_program} • {previewRow.nama_kelas || '-'}</p>
              </div>
            </div>

            <div className="bg-amber-50/60 border border-amber-100 rounded-xl p-4">
              <p className="text-xs font-bold text-[#EA580C] uppercase">Capaian Level / Materi</p>
              <p className="text-sm font-bold text-slate-900 mt-1">{previewRow.capaian_level}</p>
            </div>

            <div className="space-y-3">
              {getDetailItems(previewRow).map((item, idx) => {
                const val = Number(item.nilai || 0);
                return (
                  <div key={`${item.kriteria}-${idx}`}>
                    <div className="flex items-center justify-between text-xs font-semibold mb-1">
                      <span className="text-slate-700">{item.kriteria}</span>
                      <span className="text-[#EA580C] tabular-nums">{val} / 5</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-[#EA580C] rounded-full" style={{ width: `${(val / 5) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-xs font-bold text-slate-500 uppercase mb-1">Catatan Guru ({previewRow.nama_guru})</p>
                <p className="text-sm text-slate-800">{previewRow.catatan_perkembangan}</p>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-100">
                <p className="text-xs font-bold text-emerald-700 uppercase mb-1">Saran Latihan di Rumah</p>
                <p className="text-sm text-slate-800">{previewRow.rekomendasi_ortu || 'Terus berikan apresiasi atas semangat belajar Ananda.'}</p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
}
