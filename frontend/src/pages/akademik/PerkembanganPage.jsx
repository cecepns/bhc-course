import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, FileText, Printer, MessageCircle, Trash2 } from 'lucide-react';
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

const ASPEK = [
  { key: 'nilai_membaca', label: 'Kelancaran Membaca / Berhitung' },
  { key: 'nilai_pemahaman', label: 'Pemahaman Materi' },
  { key: 'nilai_konsentrasi', label: 'Konsentrasi Belajar' },
  { key: 'nilai_kemandirian', label: 'Kemandirian' },
  { key: 'nilai_sikap', label: 'Sikap & Antusiasme' },
];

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

  const [siswaList, setSiswaList] = useState([]);
  const [guruList, setGuruList] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [previewRow, setPreviewRow] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    siswa_id: '',
    guru_id: user?.guru_id || '',
    bulan: now.getMonth() + 1,
    tahun: now.getFullYear(),
    capaian_level: '',
    nilai_membaca: 4,
    nilai_pemahaman: 4,
    nilai_konsentrasi: 4,
    nilai_kemandirian: 4,
    nilai_sikap: 5,
    catatan_perkembangan: '',
    rekomendasi_ortu: '',
  });

  const loadRefs = useCallback(async () => {
    try {
      const [sRes, gRes] = await Promise.all([
        requestGet(API_ENDPOINTS.SISWA.LIST, { limit: 100, status: 'aktif' }),
        requestGet(API_ENDPOINTS.GURU.LIST, { limit: 100, status: 'aktif' }),
      ]);
      setSiswaList(sRes.data || []);
      setGuruList(gRes.data || []);
    } catch {
      // Ignore
    }
  }, []);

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
    loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, bulan, tahun]);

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
        const avg = (
          (Number(r.nilai_membaca) +
            Number(r.nilai_pemahaman) +
            Number(r.nilai_konsentrasi) +
            Number(r.nilai_kemandirian) +
            Number(r.nilai_sikap)) /
          5
        ).toFixed(1);
        return <span className="font-extrabold text-[#7C1248] tabular-nums">{avg} / 5.0</span>;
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
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-50 text-[#7C1248] hover:bg-pink-100 text-xs font-semibold"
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
        actions={
          <button
            type="button"
            onClick={() => {
              setForm((f) => ({ ...f, bulan, tahun, guru_id: user?.guru_id || guruList[0]?.id || '' }));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#7C1248] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Buat Monthly Report
          </button>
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
                mapOption={(s) => ({ value: s.id, label: `${s.nama_siswa} (${s.nis})`, data: s })}
                onChange={(val) => setForm((f) => ({ ...f, siswa_id: val }))}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
            {ASPEK.map((a) => (
              <div key={a.key} className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">{a.label}</span>
                <div className="w-24">
                  <AppSelect
                    value={form[a.key]}
                    isSearchable={false}
                    onChange={(val) => setForm((f) => ({ ...f, [a.key]: Number(val) }))}
                    options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: `${n} / 5` }))}
                  />
                </div>
              </div>
            ))}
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
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#7C1248] text-white text-sm font-semibold">
              {saving ? 'Menyimpan...' : 'Simpan Rapor'}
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
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 no-print"
              >
                <Printer className="w-4 h-4" />
                Cetak Rapor
              </button>
              {previewRow.no_hp_ortu && (
                <a
                  href={buildWhatsAppUrl(
                    previewRow.no_hp_ortu,
                    `Assalamu’alaikum Ayah/Bunda 🙏\n\nBerikut ringkasan Monthly Report perkembangan belajar Ananda *${previewRow.nama_siswa}* bulan *${NAMA_BULAN[previewRow.bulan - 1]} ${previewRow.tahun}* di Rumah Belajar Anak Hebat:\n\n📘 Capaian: ${previewRow.capaian_level}\n📝 Catatan Guru: ${previewRow.catatan_perkembangan}\n💡 Rekomendasi: ${previewRow.rekomendasi_ortu || '-'}\n\nLaporan lengkap dapat dilihat langsung di Portal Orang Tua. Terima kasih 🌟`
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
                <img src="/logo.jpeg" alt="Logo" className="w-12 h-12 rounded-xl object-cover" />
                <div>
                  <h4 className="font-extrabold text-slate-900">Rumah Belajar Anak Hebat</h4>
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

            <div className="bg-pink-50/60 border border-pink-100 rounded-xl p-4">
              <p className="text-xs font-bold text-[#7C1248] uppercase">Capaian Level / Materi</p>
              <p className="text-sm font-bold text-slate-900 mt-1">{previewRow.capaian_level}</p>
            </div>

            <div className="space-y-3">
              {ASPEK.map((a) => {
                const val = Number(previewRow[a.key] || 0);
                return (
                  <div key={a.key}>
                    <div className="flex items-center justify-between text-xs font-semibold mb-1">
                      <span className="text-slate-700">{a.label}</span>
                      <span className="text-[#7C1248] tabular-nums">{val} / 5</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-[#7C1248] rounded-full" style={{ width: `${(val / 5) * 100}%` }} />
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
