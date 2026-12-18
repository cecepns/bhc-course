import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  MessageCircle,
  MessageSquarePlus,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { buildWhatsAppUrl, formatTanggal } from '@/utils/format';

const SEMESTER_OPTIONS = [
  { value: 1, label: 'Semester 1 (Libur Kenaikan Kelas)' },
  { value: 2, label: 'Semester 2 (Libur Akhir Tahun)' },
];

const SEMESTER_FILTER_OPTIONS = [
  { value: '', label: 'Semua Semester' },
  { value: 1, label: 'Semester 1' },
  { value: 2, label: 'Semester 2' },
];

const STATUS_KEHADIRAN_OPTIONS = [
  { value: 'terdaftar', label: 'Terdaftar' },
  { value: 'hadir', label: 'Hadir Trial Class' },
  { value: 'lanjut_daftar', label: 'Lanjut Daftar Reguler' },
  { value: 'tidak_hadir', label: 'Tidak Hadir' },
];

const STATUS_FILTER_OPTIONS = [{ value: '', label: 'Semua Status' }, ...STATUS_KEHADIRAN_OPTIONS];

const RATING_OPTIONS = [
  { value: '', label: 'Belum Diisi' },
  ...[5, 4, 3, 2, 1].map((n) => ({ value: n, label: `${'★'.repeat(n)} (${n}/5)` })),
];

const INITIAL_FORM = {
  nama_siswa: '',
  kelas_saat_ini: '',
  sekolah: '',
  nama_ortu: '',
  no_hp_ortu: '',
  program_minat: 'Baca Tulis AHE',
  semester: 2,
  tanggal_pelaksanaan: new Date().toISOString().slice(0, 10),
  jam_pelaksanaan: '09:00 - 10:30',
  status_kehadiran: 'terdaftar',
  catatan_testimoni_ortu: '',
  rating_ortu: '',
};

export function TrialClassPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [semesterFilter, setSemesterFilter] = useState('');
  const [tahunFilter, setTahunFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [stats, setStats] = useState({ yearly: [], summary: {} });
  const [settings, setSettings] = useState({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const loadStatsAndSettings = useCallback(async () => {
    try {
      const [stRes, setRes] = await Promise.all([
        requestGet(API_ENDPOINTS.TRIAL_CLASS.STATS),
        requestGet(API_ENDPOINTS.PENGATURAN),
      ]);
      setStats(stRes.data || { yearly: [], summary: {} });
      setSettings(setRes.data || {});
    } catch {
      // Ignore
    }
  }, []);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.TRIAL_CLASS.LIST, {
          page,
          limit,
          search: debouncedSearch,
          semester: semesterFilter,
          tahun: tahunFilter,
          status_kehadiran: statusFilter,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, semesterFilter, tahunFilter, statusFilter, pagination.limit]
  );

  useEffect(() => {
    loadStatsAndSettings();
  }, [loadStatsAndSettings]);

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, semesterFilter, tahunFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      nama_siswa: row.nama_siswa || '',
      kelas_saat_ini: row.kelas_saat_ini || '',
      sekolah: row.sekolah || '',
      nama_ortu: row.nama_ortu || '',
      no_hp_ortu: row.no_hp_ortu || '',
      program_minat: row.program_minat || 'Baca Tulis AHE',
      semester: Number(row.semester || 1),
      tanggal_pelaksanaan: String(row.tanggal_pelaksanaan || '').slice(0, 10),
      jam_pelaksanaan: row.jam_pelaksanaan || '09:00 - 10:30',
      status_kehadiran: row.status_kehadiran || 'terdaftar',
      catatan_testimoni_ortu: row.catatan_testimoni_ortu || '',
      rating_ortu: row.rating_ortu ? Number(row.rating_ortu) : '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const dt = new Date(`${form.tanggal_pelaksanaan}T00:00:00`);
      const payload = {
        ...form,
        tahun: dt.getFullYear(),
      };
      if (editing) {
        await requestPut(API_ENDPOINTS.TRIAL_CLASS.DETAIL(editing.id), payload);
        toast.success('Data peserta Trial Class diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.TRIAL_CLASS.LIST, payload);
        toast.success('Peserta Trial Class ditambahkan');
      }
      setModalOpen(false);
      fetchList(pagination.page, pagination.limit);
      loadStatsAndSettings();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (row) => {
    confirmToast({
      title: 'Hapus Peserta Trial Class',
      message: `Hapus data ${row.nama_siswa}?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.TRIAL_CLASS.DETAIL(row.id));
          toast.success('Data Trial Class dihapus');
          fetchList(pagination.page, pagination.limit);
          loadStatsAndSettings();
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const handlePublishTestimoni = async (row) => {
    if (!row.catatan_testimoni_ortu) {
      toast.error('Isi catatan testimoni orang tua terlebih dahulu via Edit');
      return;
    }
    try {
      await requestPost(API_ENDPOINTS.TESTIMONI.LIST, {
        nama_ortu: row.nama_ortu || `Orang Tua ${row.nama_siswa}`,
        nama_siswa: row.nama_siswa,
        program_jenjang: row.program_minat,
        sumber: 'Trial Class',
        rating: row.rating_ortu || 5,
        isi_testimoni: row.catatan_testimoni_ortu,
        tanggal: String(row.tanggal_pelaksanaan || '').slice(0, 10),
        status_tampil: 'aktif',
      });
      toast.success('Testimoni Trial Class berhasil diterbitkan ke menu Testimoni Ortu');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const buildWaTrialUrl = (row) => {
    const lembaga = settings.nama_lembaga || 'BHC COURSE';
    const alamat = settings.alamat_lembaga || 'lokasi kami';
    const pesan = `Halo ${row.nama_ortu || 'Bapak/Ibu Orang Tua'} dari Ananda *${row.nama_siswa}* (${row.kelas_saat_ini} - ${row.sekolah}),\n\nTerima kasih telah mendaftar *Program Trial Class Libur Semester ${row.semester} (${row.tahun})* di ${lembaga}.\n\nBerikut informasi jadwal Trial Class:\n• Program Minat: ${row.program_minat}\n• Tanggal: ${formatTanggal(row.tanggal_pelaksanaan)}\n• Waktu: ${row.jam_pelaksanaan} WIB\n• Tempat: ${alamat}\n\nMohon konfirmasi kehadirannya ya Bapak/Ibu. Terima kasih.`;
    return buildWhatsAppUrl(row.no_hp_ortu, pesan);
  };

  const maxYearlyCount = Math.max(1, ...(stats.yearly || []).map((y) => Number(y.total_peserta || 0)));

  const columns = [
    {
      key: 'nama_siswa',
      label: 'Siswa, Kelas & Sekolah',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_siswa}</p>
          <p className="text-xs text-slate-500">
            Kelas <span className="font-semibold text-slate-700">{r.kelas_saat_ini}</span> • {r.sekolah}
          </p>
          <p className="text-[11px] font-semibold text-[#EA580C] mt-0.5">{r.program_minat}</p>
        </div>
      ),
    },
    {
      key: 'no_hp_ortu',
      label: 'Kontak Orang Tua',
      render: (r) => (
        <div>
          <p className="text-sm font-medium text-slate-800">{r.nama_ortu || '-'}</p>
          <p className="text-xs font-mono text-slate-500">{r.no_hp_ortu}</p>
        </div>
      ),
    },
    {
      key: 'tanggal_pelaksanaan',
      label: 'Waktu Pelaksanaan',
      render: (r) => (
        <div>
          <span className="inline-flex px-2 py-0.5 rounded-md bg-amber-50 text-[#EA580C] text-[11px] font-bold">
            Semester {r.semester} ({r.tahun})
          </span>
          <p className="text-xs font-semibold text-slate-800 mt-1">{formatTanggal(r.tanggal_pelaksanaan)}</p>
          <p className="text-[11px] text-slate-500">{r.jam_pelaksanaan} WIB</p>
        </div>
      ),
    },
    {
      key: 'catatan_testimoni_ortu',
      label: 'Testimoni Orang Tua',
      render: (r) =>
        r.catatan_testimoni_ortu ? (
          <div className="max-w-xs space-y-1">
            {r.rating_ortu && (
              <div className="flex items-center gap-0.5 text-amber-500">
                {Array.from({ length: Number(r.rating_ortu) }).map((_, i) => (
                  <Star key={i} className="w-3 h-3 fill-amber-400" />
                ))}
              </div>
            )}
            <p className="text-xs text-slate-700 line-clamp-2">“{r.catatan_testimoni_ortu}”</p>
          </div>
        ) : (
          <span className="text-xs text-slate-400 italic">Belum ada catatan</span>
        ),
    },
    {
      key: 'status_kehadiran',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status_kehadiran} />,
    },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <a
            href={buildWaTrialUrl(r)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold"
            title="Hubungi WA Orang Tua (Info Jadwal Trial)"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WA Ortu
          </a>
          {r.catatan_testimoni_ortu && (
            <button
              type="button"
              onClick={() => handlePublishTestimoni(r)}
              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"
              title="Salin ke Testimoni Orang Tua"
            >
              <MessageSquarePlus className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#EA580C] hover:bg-amber-50"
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
        </div>
      ),
    },
  ];

  return (
    <Layout title="Program Trial Class">
      <PageHeader
        title="Program Trial Class (Libur Semester 1 & 2)"
        subtitle="Pendataan peserta Trial Class liburan semester, jadwal WA ke orang tua, testimoni, dan grafik tahunan"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Tambah Peserta Trial
          </button>
        }
      />

      {/* Info Jadwal & Ringkasan Peserta */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Total Peserta Trial Class</p>
            <Users className="w-4 h-4 text-[#EA580C]" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{stats.summary?.total_all || 0}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Akumulasi seluruh tahun</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Libur Semester 1</p>
            <CalendarClock className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-extrabold text-sky-700 mt-1 tabular-nums">{stats.summary?.total_sem1 || 0}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Pelaksanaan: Libur Juni – Juli</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Libur Semester 2</p>
            <Sparkles className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold text-amber-700 mt-1 tabular-nums">{stats.summary?.total_sem2 || 0}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Pelaksanaan: Libur Desember – Januari</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Lanjut Daftar Reguler</p>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {stats.summary?.total_konversi || 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Konversi menjadi siswa aktif</p>
        </div>
      </div>

      {/* Grafik Jumlah Peserta Trial Class Tahun ke Tahun */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#EA580C]" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Grafik Peserta Trial Class dari Tahun ke Tahun</h2>
              <p className="text-xs text-slate-500">Perbandingan jumlah peserta Semester 1 vs Semester 2 per tahun</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded bg-sky-500 inline-block" /> Semester 1
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded bg-amber-500 inline-block" /> Semester 2
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded bg-[#EA580C] inline-block" /> Total Peserta
            </span>
          </div>
        </div>

        {(stats.yearly || []).length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">Belum ada data statistik tahunan</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {stats.yearly.map((y) => {
              const totalPct = Math.round((y.total_peserta / maxYearlyCount) * 100);
              const sem1Pct = Math.round((y.semester_1 / maxYearlyCount) * 100);
              const sem2Pct = Math.round((y.semester_2 / maxYearlyCount) * 100);
              return (
                <div key={y.tahun} className="rounded-xl border border-slate-200 p-4 bg-slate-50/50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-extrabold text-slate-900">Tahun {y.tahun}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-[#EA580C] text-xs font-bold">
                      {y.total_peserta} Peserta
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div>
                      <div className="flex justify-between text-slate-600 mb-0.5">
                        <span>Semester 1 (Libur Juni)</span>
                        <span className="font-bold tabular-nums">{y.semester_1} siswa</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-sky-500 rounded-full" style={{ width: `${Math.max(4, sem1Pct)}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-600 mb-0.5">
                        <span>Semester 2 (Libur Des)</span>
                        <span className="font-bold tabular-nums">{y.semester_2} siswa</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full" style={{ width: `${Math.max(4, sem2Pct)}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-700 font-semibold mb-0.5">
                        <span>Total &amp; Lanjut Daftar</span>
                        <span className="tabular-nums">
                          {y.total_peserta} ({y.lanjut_daftar} lanjut)
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-[#EA580C] rounded-full" style={{ width: `${Math.max(6, totalPct)}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        error={error}
        onRetry={() => fetchList(pagination.page, pagination.limit)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama siswa, sekolah, no HP, atau testimoni..."
        filters={
          <>
            <div className="w-40">
              <AppSelect
                options={SEMESTER_FILTER_OPTIONS}
                value={semesterFilter}
                onChange={(val) => setSemesterFilter(val)}
              />
            </div>
            <div className="w-48">
              <AppSelect options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(val) => setStatusFilter(val)} />
            </div>
            <input
              type="number"
              placeholder="Tahun"
              value={tahunFilter}
              onChange={(e) => setTahunFilter(e.target.value)}
              className="w-24 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white"
            />
          </>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
        emptyTitle="Belum ada peserta Trial Class"
        emptyDescription="Tambahkan calon siswa peserta Trial Class libur semester di sini."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Peserta Trial Class' : 'Tambah Peserta Trial Class'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Nama Siswa" required>
              <input
                type="text"
                className={inputClass}
                value={form.nama_siswa}
                onChange={(e) => setForm((f) => ({ ...f, nama_siswa: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Kelas Saat Ini" required>
              <input
                type="text"
                placeholder="Contoh: TK B / 4 SD / 8 SMP"
                className={inputClass}
                value={form.kelas_saat_ini}
                onChange={(e) => setForm((f) => ({ ...f, kelas_saat_ini: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Asal Sekolah" required>
              <input
                type="text"
                placeholder="Contoh: SDN 1 Magetan"
                className={inputClass}
                value={form.sekolah}
                onChange={(e) => setForm((f) => ({ ...f, sekolah: e.target.value }))}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Nama Orang Tua">
              <input
                type="text"
                className={inputClass}
                value={form.nama_ortu}
                onChange={(e) => setForm((f) => ({ ...f, nama_ortu: e.target.value }))}
              />
            </FormField>
            <FormField label="No WhatsApp Siswa" required>
              <input
                type="text"
                placeholder="62812..."
                className={inputClass}
                value={form.no_hp_ortu}
                onChange={(e) => setForm((f) => ({ ...f, no_hp_ortu: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="No WhatsApp Orangtua (Opsional)">
              <input
                type="text"
                placeholder="62812... (boleh kosong)"
                className={inputClass}
                value={form.no_hp_ortu_alt || ''}
                onChange={(e) => setForm((f) => ({ ...f, no_hp_ortu_alt: e.target.value }))}
              />
            </FormField>
            <FormField label="Program Minat">
              <input
                type="text"
                placeholder="Baca Tulis AHE / Bahasa Inggris / Matematika"
                className={inputClass}
                value={form.program_minat}
                onChange={(e) => setForm((f) => ({ ...f, program_minat: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Periode Semester Libur" required>
              <AppSelect
                options={SEMESTER_OPTIONS}
                value={form.semester}
                onChange={(val) => setForm((f) => ({ ...f, semester: val }))}
              />
            </FormField>
            <FormField label="Tanggal Pelaksanaan" required>
              <AppDatePicker
                value={form.tanggal_pelaksanaan}
                onChange={(val) => setForm((f) => ({ ...f, tanggal_pelaksanaan: val }))}
                required
              />
            </FormField>
            <FormField label="Jam Pelaksanaan" required>
              <input
                type="text"
                placeholder="09:00 - 10:30"
                className={inputClass}
                value={form.jam_pelaksanaan}
                onChange={(e) => setForm((f) => ({ ...f, jam_pelaksanaan: e.target.value }))}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Status Kehadiran">
              <AppSelect
                options={STATUS_KEHADIRAN_OPTIONS}
                value={form.status_kehadiran}
                onChange={(val) => setForm((f) => ({ ...f, status_kehadiran: val }))}
              />
            </FormField>
            <FormField label="Rating Kepuasan Ortu">
              <AppSelect
                options={RATING_OPTIONS}
                value={form.rating_ortu}
                onChange={(val) => setForm((f) => ({ ...f, rating_ortu: val }))}
              />
            </FormField>
          </div>

          <FormField label="Catatan Testimoni Orang Tua Setelah Ikut Trial Class">
            <textarea
              rows={3}
              className={inputClass}
              value={form.catatan_testimoni_ortu}
              onChange={(e) => setForm((f) => ({ ...f, catatan_testimoni_ortu: e.target.value }))}
              placeholder="Tuliskan respon dan kesan orang tua setelah anak mengikuti Trial Class..."
            />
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
              className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
            >
              {saving ? 'Menyimpan...' : 'Simpan Peserta'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
