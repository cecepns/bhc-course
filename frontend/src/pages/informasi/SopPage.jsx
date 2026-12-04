import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BookOpenCheck, Copy, Download, Eye, FileText, MessageCircle, Pencil, Plus, Printer, Send, Trash2, Upload } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect, AsyncApiSelect } from '@/components/AppSelect';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { buildWhatsAppUrl, formatTanggal, getAssetUrl } from '@/utils/format';
import { printSopDokumen } from '@/utils/printReport';

const KATEGORI_OPTIONS = [
  { value: 'guru', label: 'SOP Guru' },
  { value: 'ortu', label: 'SOP Orang Tua' },
  { value: 'umum', label: 'SOP Umum / Admin' },
];

const KATEGORI_FILTER_OPTIONS = [{ value: '', label: 'Semua Kategori SOP' }, ...KATEGORI_OPTIONS];

const STATUS_OPTIONS = [
  { value: 'aktif', label: 'Aktif' },
  { value: 'nonaktif', label: 'Nonaktif' },
];

const INITIAL_FORM = {
  judul: '',
  kategori: 'guru',
  ringkasan: '',
  isi_sop: '',
  urutan: 1,
  status: 'aktif',
};

function SopManager({ mode = 'kumpulan' }) {
  const { user } = useAuth();
  const canManage = ['owner', 'admin'].includes(user?.role);
  const fixedKategori = mode === 'guru' ? 'guru' : mode === 'ortu' ? 'ortu' : '';

  const pageMeta =
    mode === 'guru'
      ? { title: 'SOP untuk Guru', subtitle: 'Standar Operasional Prosedur mengajar, absensi, dan laporan siswa' }
      : mode === 'ortu'
        ? { title: 'SOP untuk Orang Tua', subtitle: 'Panduan pembayaran SPP, tata tertib, dan izin ketidakhadiran siswa' }
        : { title: 'Kumpulan SOP Lembaga', subtitle: 'Pusat pengelolaan seluruh SOP Guru, Orang Tua, dan Operasional Admin' };

  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [kategoriFilter, setKategoriFilter] = useState(fixedKategori);

  const [modalOpen, setModalOpen] = useState(false);
  const [detailRow, setDetailRow] = useState(null);
  const [sendRow, setSendRow] = useState(null);
  const [sendForm, setSendForm] = useState({
    siswa_id: '',
    siswa_label: '',
    nama_ortu: '',
    no_hp: '',
    pesan: '',
  });
  const [settings, setSettings] = useState({});
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ ...INITIAL_FORM, kategori: fixedKategori || 'guru' });
  const [lampiranFile, setLampiranFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const buildSopWaMessage = useCallback(
    (sop, namaOrtu = '') => {
      if (!sop) return '';
      const lembaga = settings.nama_lembaga || 'Rumah Belajar Anak Hebat';
      const sapaan = namaOrtu ? `Bapak/Ibu ${namaOrtu}` : 'Bapak/Ibu Orang Tua Siswa';
      const lines = [
        `Halo ${sapaan},`,
        `Berikut kami sampaikan *${sop.judul}* dari *${lembaga}*:`,
        '',
      ];
      if (sop.ringkasan) {
        lines.push(`_${sop.ringkasan}_`, '');
      }
      lines.push(sop.isi_sop || '');
      if (sop.lampiran) {
        lines.push('', `Lampiran SOP: ${getAssetUrl(sop.lampiran)}`);
      }
      lines.push('', `Terima kasih atas perhatian dan kerja samanya.`, `${lembaga}`);
      return lines.join('\n');
    },
    [settings.nama_lembaga]
  );

  useEffect(() => {
    requestGet(API_ENDPOINTS.PENGATURAN)
      .then((res) => setSettings(res.data || {}))
      .catch(() => {});
  }, []);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.SOP.LIST, {
          page,
          limit,
          search: debouncedSearch,
          kategori: fixedKategori || kategoriFilter,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, fixedKategori, kategoriFilter, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, fixedKategori, kategoriFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...INITIAL_FORM, kategori: fixedKategori || kategoriFilter || 'guru' });
    setLampiranFile(null);
    setModalOpen(true);
  };

  const openSendModal = (row) => {
    setSendRow(row);
    setSendForm({
      siswa_id: '',
      siswa_label: '',
      nama_ortu: '',
      no_hp: '',
      pesan: buildSopWaMessage(row, ''),
    });
  };

  const handleCopyText = async (text, label = 'Teks SOP') => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} berhasil disalin! Siap ditempel di WhatsApp.`);
    } catch {
      toast.error('Gagal menyalin teks');
    }
  };

  const handleSendWhatsApp = () => {
    if (!sendForm.no_hp || !String(sendForm.no_hp).trim()) {
      toast.error('Pilih siswa atau masukkan nomor WhatsApp orang tua terlebih dahulu');
      return;
    }
    window.open(buildWhatsAppUrl(sendForm.no_hp, sendForm.pesan), '_blank', 'noopener,noreferrer');
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      judul: row.judul || '',
      kategori: row.kategori || 'guru',
      ringkasan: row.ringkasan || '',
      isi_sop: row.isi_sop || '',
      urutan: row.urutan || 1,
      status: row.status || 'aktif',
    });
    setLampiranFile(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([k, v]) => payload.append(k, v ?? ''));
      if (lampiranFile) payload.append('lampiran', lampiranFile);

      if (editing) {
        await requestPut(API_ENDPOINTS.SOP.DETAIL(editing.id), payload);
        toast.success('SOP berhasil diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.SOP.LIST, payload);
        toast.success('SOP berhasil ditambahkan');
      }
      setModalOpen(false);
      fetchList(pagination.page, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (row) => {
    confirmToast({
      title: 'Hapus SOP',
      message: `Hapus dokumen "${row.judul}"?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.SOP.DETAIL(row.id));
          toast.success('SOP dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const columns = [
    {
      key: 'urutan',
      label: 'No',
      render: (r) => <span className="font-bold text-slate-500 tabular-nums">#{r.urutan}</span>,
    },
    {
      key: 'judul',
      label: 'Judul & Ringkasan SOP',
      render: (r) => (
        <div className="max-w-md">
          <p className="font-semibold text-slate-900">{r.judul}</p>
          {r.ringkasan && <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{r.ringkasan}</p>}
        </div>
      ),
    },
    ...(mode === 'kumpulan'
      ? [{ key: 'kategori', label: 'Kategori', render: (r) => <StatusBadge status={r.kategori} /> }]
      : []),
    {
      key: 'lampiran',
      label: 'Lampiran',
      render: (r) =>
        r.lampiran ? (
          <a
            href={getAssetUrl(r.lampiran)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#7C1248] hover:underline"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh File
          </a>
        ) : (
          <span className="text-xs text-slate-400">-</span>
        ),
    },
    {
      key: 'updated_at',
      label: 'Diperbarui',
      render: (r) => <span className="text-xs text-slate-500">{formatTanggal(r.updated_at || r.created_at)}</span>,
    },
    ...(canManage ? [{ key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> }] : []),
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDetailRow(r)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-50 text-[#7C1248] hover:bg-pink-100 text-xs font-semibold"
          >
            <Eye className="w-3.5 h-3.5" />
            Baca SOP
          </button>
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => openSendModal(r)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold"
                title="Kirim SOP ke Orang Tua via WhatsApp"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Kirim ke Ortu
              </button>
              <button
                type="button"
                onClick={() => openEdit(r)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#7C1248] hover:bg-pink-50"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(r)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <Layout title={pageMeta.title}>
      <PageHeader
        title={pageMeta.title}
        subtitle={pageMeta.subtitle}
        actions={
          canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#7C1248] hover:bg-[#640D39] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Tambah SOP
            </button>
          )
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        error={error}
        onRetry={() => fetchList(pagination.page, pagination.limit)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari judul atau isi SOP..."
        filters={
          mode === 'kumpulan' ? (
            <div className="w-52">
              <AppSelect
                options={KATEGORI_FILTER_OPTIONS}
                value={kategoriFilter}
                onChange={(val) => setKategoriFilter(val)}
              />
            </div>
          ) : null
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
        emptyTitle="Belum ada dokumen SOP"
        emptyDescription="Dokumen SOP akan tampil di sini setelah ditambahkan oleh admin atau owner."
      />

      {/* Modal Baca SOP */}
      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        title={detailRow?.judul || 'Detail SOP'}
        size="lg"
      >
        {detailRow && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={detailRow.kategori} />
              <StatusBadge status={detailRow.status} />
              <span className="text-xs text-slate-500">Urutan #{detailRow.urutan}</span>
            </div>
            {detailRow.ringkasan && (
              <div className="p-3 rounded-xl bg-pink-50/60 border border-pink-100 text-sm text-slate-700 font-medium">
                {detailRow.ringkasan}
              </div>
            )}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
              {detailRow.isi_sop}
            </div>
            {detailRow.lampiran && (
              <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <FileText className="w-4 h-4 text-[#7C1248]" />
                  Lampiran Dokumen SOP
                </div>
                <a
                  href={getAssetUrl(detailRow.lampiran)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C1248] text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Buka / Unduh
                </a>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleCopyText(buildSopWaMessage(detailRow, ''), 'Teks SOP')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" />
                Salin Teks
              </button>
              <button
                type="button"
                onClick={() => printSopDokumen(detailRow, settings)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak / Simpan PDF
              </button>
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    const target = detailRow;
                    setDetailRow(null);
                    openSendModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Kirim ke Ortu (WA)
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Kirim SOP ke Orang Tua via WhatsApp */}
      <Modal
        open={Boolean(sendRow)}
        onClose={() => setSendRow(null)}
        title={`Kirim SOP ke Orang Tua • ${sendRow?.judul || ''}`}
        size="lg"
      >
        {sendRow && (
          <div className="space-y-4">
            <FormField label="Pilih Siswa / Orang Tua Terdaftar (Opsional)">
              <AsyncApiSelect
                endpoint={API_ENDPOINTS.SISWA.LIST}
                params={{ status: 'aktif' }}
                value={sendForm.siswa_id}
                selectedLabel={sendForm.siswa_label}
                placeholder="Cari nama siswa atau orang tua..."
                mapOption={(s) => ({
                  value: s.id,
                  label: `${s.nama_siswa} • Ortu: ${s.nama_ortu || '-'} (${s.no_hp_ortu || 'Belum ada HP'})`,
                  data: s,
                })}
                onChange={(val, s) => {
                  const namaOrtu = s?.nama_ortu || '';
                  setSendForm((f) => ({
                    ...f,
                    siswa_id: val || '',
                    siswa_label: s
                      ? `${s.nama_siswa} • Ortu: ${s.nama_ortu || '-'} (${s.no_hp_ortu || 'Belum ada HP'})`
                      : '',
                    nama_ortu: namaOrtu,
                    no_hp: s?.no_hp_ortu || f.no_hp,
                    pesan: buildSopWaMessage(sendRow, namaOrtu),
                  }));
                }}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Nama Orang Tua / Wali">
                <input
                  type="text"
                  className={inputClass}
                  placeholder="Contoh: Bunda Rina"
                  value={sendForm.nama_ortu}
                  onChange={(e) => {
                    const namaOrtu = e.target.value;
                    setSendForm((f) => ({
                      ...f,
                      nama_ortu: namaOrtu,
                      pesan: buildSopWaMessage(sendRow, namaOrtu),
                    }));
                  }}
                />
              </FormField>
              <FormField label="No. WhatsApp Orang Tua" required>
                <input
                  type="text"
                  className={inputClass}
                  placeholder="0812... atau 62812..."
                  value={sendForm.no_hp}
                  onChange={(e) => setSendForm((f) => ({ ...f, no_hp: e.target.value }))}
                />
              </FormField>
            </div>

            <FormField label="Preview & Edit Pesan WhatsApp">
              <textarea
                rows={8}
                className={inputClass}
                value={sendForm.pesan}
                onChange={(e) => setSendForm((f) => ({ ...f, pesan: e.target.value }))}
              />
            </FormField>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleCopyText(sendForm.pesan, 'Pesan SOP')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" />
                Salin Pesan (Untuk Grup WA)
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSendRow(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                >
                  <Send className="w-4 h-4" />
                  Kirim via WhatsApp
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Tambah / Edit SOP */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Dokumen SOP' : 'Tambah Dokumen SOP'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <FormField label="Judul SOP" required>
                <input
                  type="text"
                  className={inputClass}
                  value={form.judul}
                  onChange={(e) => setForm((f) => ({ ...f, judul: e.target.value }))}
                  required
                />
              </FormField>
            </div>
            <FormField label="No. Urut">
              <input
                type="number"
                min={1}
                className={inputClass}
                value={form.urutan}
                onChange={(e) => setForm((f) => ({ ...f, urutan: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Sasaran / Kategori SOP" required>
              <AppSelect
                options={KATEGORI_OPTIONS}
                value={form.kategori}
                isDisabled={Boolean(fixedKategori)}
                onChange={(val) => setForm((f) => ({ ...f, kategori: val }))}
              />
            </FormField>
            <FormField label="Status">
              <AppSelect
                options={STATUS_OPTIONS}
                value={form.status}
                onChange={(val) => setForm((f) => ({ ...f, status: val }))}
              />
            </FormField>
          </div>

          <FormField label="Ringkasan Singkat">
            <input
              type="text"
              className={inputClass}
              value={form.ringkasan}
              onChange={(e) => setForm((f) => ({ ...f, ringkasan: e.target.value }))}
              placeholder="Ringkasan 1 kalimat tujuan SOP..."
            />
          </FormField>

          <FormField label="Isi Langkah & Aturan SOP" required>
            <textarea
              rows={6}
              className={inputClass}
              value={form.isi_sop}
              onChange={(e) => setForm((f) => ({ ...f, isi_sop: e.target.value }))}
              placeholder="1. Langkah pertama..."
              required
            />
          </FormField>

          <FormField label="Lampiran File PDF / Gambar (Opsional)">
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-semibold text-slate-600">
              <Upload className="w-4 h-4 text-[#7C1248]" />
              <span>{lampiranFile ? lampiranFile.name : 'Pilih file PDF / gambar lampiran...'}</span>
              <input
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => setLampiranFile(e.target.files?.[0] || null)}
              />
            </label>
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7C1248] text-white text-sm font-semibold"
            >
              <BookOpenCheck className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan SOP'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}

export function SopGuruPage() {
  return <SopManager mode="guru" />;
}

export function SopOrtuPage() {
  return <SopManager mode="ortu" />;
}

export function KumpulanSopPage() {
  return <SopManager mode="kumpulan" />;
}
