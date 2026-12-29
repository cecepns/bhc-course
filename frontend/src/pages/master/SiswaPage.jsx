import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, inputClass } from '@/components/FormField';
import { AppSelect, AsyncApiSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { useDebounce } from '@/hooks/useDebounce';
import { MAPEL_OPTIONS, PROGRAM_BRANCH_OPTIONS } from '@/utils/options';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { formatRibuanInput, formatRupiah, formatTanggal, parseRibuanInput, toTitleCaseName } from '@/utils/format';

const INITIAL_FORM = {
  nama_siswa: '',
  nama_panggilan: '',
  tanggal_lahir: '',
  jenis_kelamin: 'L',
  program_id: '',
  program_pilihan: [],
  mapel_pilihan: [],
  kelas_id: '',
  kelas_ids: [],
  ortu_user_id: '',
  asal_sekolah: '',
  nama_ortu: '',
  no_hp_siswa: '',
  no_hp_ortu: '',
  skema_bayar: 'bulanan',
  alamat: '',
  tanggal_mulai: new Date().toISOString().slice(0, 10),
  tanggal_jatuh_tempo: new Date().getDate(),
  spp_nominal: '',
  status: 'aktif',
};

export function SiswaPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [programFilter, setProgramFilter] = useState('');

  const [programs, setPrograms] = useState([]);
  const [classes, setClasses] = useState([]);
  const [ortuUsers, setOrtuUsers] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const loadRefs = useCallback(async () => {
    try {
      const [pRes, kRes, uRes] = await Promise.all([
        requestGet(API_ENDPOINTS.PROGRAM.LIST, { limit: 100 }),
        requestGet(API_ENDPOINTS.KELAS.LIST, { limit: 100 }),
        requestGet(API_ENDPOINTS.USERS.LIST, { limit: 100, role: 'ortu' }),
      ]);
      setPrograms(pRes.data || []);
      setClasses(kRes.data || []);
      setOrtuUsers(uRes.data || []);
    } catch {
      // Optional reference load
    }
  }, []);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.SISWA.LIST, {
          page,
          limit,
          search: debouncedSearch,
          status: statusFilter,
          program_id: programFilter,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err, 'Gagal memuat data siswa'));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, statusFilter, programFilter, pagination.limit]
  );

  useEffect(() => {
    loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, statusFilter, programFilter]);

  const openCreate = () => {
    setEditing(null);
    const defaultProg = programs[0];
    setForm({
      ...INITIAL_FORM,
      program_id: defaultProg?.id || '',
      spp_nominal: defaultProg?.biaya_spp || '',
    });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    const existingKelasIds = Array.isArray(row.kelas_list) && row.kelas_list.length > 0
      ? row.kelas_list.map((k) => Number(k.kelas_id))
      : row.kelas_id
        ? [Number(row.kelas_id)]
        : [];
    setForm({
      nama_siswa: toTitleCaseName(row.nama_siswa || ''),
      nama_panggilan: toTitleCaseName(row.nama_panggilan || ''),
      tanggal_lahir: row.tanggal_lahir || '',
      jenis_kelamin: row.jenis_kelamin || 'L',
      program_id: row.program_id || '',
      program_nama: row.nama_program || '',
      program_pilihan: (() => {
        try {
          const parsed = JSON.parse(row.program_pilihan_json || '[]');
          return Array.isArray(parsed) ? parsed : row.nama_program ? [row.nama_program] : [];
        } catch {
          return row.nama_program ? [row.nama_program] : [];
        }
      })(),
      mapel_pilihan: (() => {
        try {
          const parsed = JSON.parse(row.mapel_pilihan_json || '[]');
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      })(),
      kelas_id: row.kelas_id || '',
      kelas_ids: existingKelasIds,
      ortu_user_id: row.ortu_user_id || '',
      asal_sekolah: row.asal_sekolah || '',
      nama_ortu: row.nama_ortu || '',
      no_hp_siswa: row.no_hp_siswa || row.no_hp_ortu || '',
      no_hp_ortu: row.no_hp_ortu || '',
      skema_bayar: row.skema_bayar || 'bulanan',
      alamat: row.alamat || '',
      tanggal_mulai: row.tanggal_mulai || '',
      tanggal_jatuh_tempo: row.tanggal_jatuh_tempo || 10,
      spp_nominal: row.spp_nominal || '',
      status: row.status || 'aktif',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nama_siswa || (!form.program_id && !form.program_nama && !(form.program_pilihan || []).length) || !form.no_hp_siswa) {
      toast.error('Nama siswa, program, dan No WhatsApp Siswa wajib diisi');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await requestPut(API_ENDPOINTS.SISWA.DETAIL(editing.id), form);
        toast.success('Data siswa diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.SISWA.LIST, form);
        toast.success('Siswa baru ditambahkan');
      }
      setModalOpen(false);
      fetchList(pagination.page, pagination.limit);
      loadRefs();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (row) => {
    confirmToast({
      title: 'Hapus Data Siswa',
      message: `Hapus siswa ${row.nama_siswa}?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.SISWA.DETAIL(row.id));
          toast.success('Siswa berhasil dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const columns = [
    {
      key: 'nama_siswa',
      label: 'Siswa',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">
            {r.nama_siswa}
            {r.jenjang_kelas && (
              <span className="ml-1.5 px-2 py-0.5 rounded-full bg-amber-50 text-[#EA580C] border border-amber-200 text-[10px] font-bold">
                {r.jenjang_kelas}
              </span>
            )}
          </p>
          <p className="text-xs text-slate-400 font-mono">{r.nis}</p>
        </div>
      ),
    },
    {
      key: 'program',
      label: 'Program & Kelas',
      render: (r) => {
        let extraMapel = null;
        if (r.program_pilihan_json) {
          try {
            const list = JSON.parse(r.program_pilihan_json);
            if (Array.isArray(list) && list.length > 1) {
              extraMapel = list.map((item) => item.nama_program).join(', ');
            }
          } catch {
            // Ignore
          }
        }
        const kelasNames =
          Array.isArray(r.kelas_list) && r.kelas_list.length > 0
            ? r.kelas_list.map((k) => k.nama_kelas).join(', ')
            : r.nama_kelas || 'Belum pilih kelas';
        return (
          <div>
            <p className="font-medium text-slate-800">{extraMapel || r.nama_program || '-'}</p>
            <p className="text-xs text-slate-500">
              {kelasNames}
              {r.catatan_pendaftaran ? ` • Sekelas: ${r.catatan_pendaftaran}` : ''}
            </p>
          </div>
        );
      },
    },
    {
      key: 'ortu',
      label: 'Sekolah & WhatsApp',
      render: (r) => (
        <div>
          <p className="text-slate-800 font-medium">{r.asal_sekolah || r.nama_ortu || '-'}</p>
          <p className="text-xs text-slate-500">
            Siswa: {r.no_hp_siswa || r.no_hp_ortu || '-'}
            {r.no_hp_ortu && r.no_hp_siswa && r.no_hp_ortu !== r.no_hp_siswa ? ` • Ortu: ${r.no_hp_ortu}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'jatuh_tempo',
      label: 'Biaya & Skema',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 tabular-nums">
            {formatRupiah(r.spp_nominal)}{' '}
            <span className="text-[11px] font-semibold text-[#EA580C]">
              ({r.skema_bayar === 'per_pertemuan' ? 'Per Pertemuan' : 'Bulanan'})
            </span>
          </p>
          <p className="text-xs text-slate-500">
            {r.skema_bayar === 'per_pertemuan'
              ? `Bayar setiap datang • Mulai ${formatTanggal(r.tanggal_mulai)}`
              : `Setiap tgl ${r.tanggal_jatuh_tempo} • Mulai ${formatTanggal(r.tanggal_mulai)}`}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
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
            onClick={() => openEdit(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#EA580C] hover:bg-amber-50"
            title="Edit"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleDelete(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
            title="Hapus"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <Layout title="Data Siswa">
      <PageHeader
        title="Data Siswa"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            Tambah Siswa
          </button>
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
        searchPlaceholder="Cari nama siswa, NIS, atau ortu..."
        filters={
          <>
            <div className="w-48">
              <AsyncApiSelect
                endpoint={API_ENDPOINTS.PROGRAM.LIST}
                params={{ status: 'aktif' }}
                value={programFilter}
                onChange={(val) => setProgramFilter(val)}
                placeholder="Semua Program"
                mapOption={(p) => ({ value: p.id, label: p.nama_program, data: p })}
              />
            </div>
            <div className="w-36">
              <AppSelect
                value={statusFilter}
                onChange={(val) => setStatusFilter(val)}
                options={[
                  { value: '', label: 'Semua Status' },
                  { value: 'aktif', label: 'Aktif' },
                  { value: 'cuti', label: 'Cuti' },
                  { value: 'lulus', label: 'Lulus' },
                  { value: 'nonaktif', label: 'Nonaktif' },
                ]}
              />
            </div>
          </>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Nama Lengkap Siswa" required>
              <input
                type="text"
                className={inputClass}
                value={form.nama_siswa}
                onChange={(e) => setForm((f) => ({ ...f, nama_siswa: toTitleCaseName(e.target.value) }))}
                required
              />
            </FormField>
            <FormField label="Nama Panggilan">
              <input
                type="text"
                className={inputClass}
                value={form.nama_panggilan}
                onChange={(e) => setForm((f) => ({ ...f, nama_panggilan: toTitleCaseName(e.target.value) }))}
              />
            </FormField>
            <FormField label="Jenis Kelamin">
              <AppSelect
                value={form.jenis_kelamin}
                onChange={(val) => setForm((f) => ({ ...f, jenis_kelamin: val }))}
                options={[
                  { value: 'L', label: 'Laki-laki' },
                  { value: 'P', label: 'Perempuan' },
                ]}
              />
            </FormField>
            <FormField label="Tanggal Lahir">
              <AppDatePicker
                value={form.tanggal_lahir}
                onChange={(val) => setForm((f) => ({ ...f, tanggal_lahir: val }))}
              />
            </FormField>
            <FormField label="Program Belajar (Bisa Lebih dari 1)" required>
              <AppSelect
                isMulti
                value={form.program_pilihan}
                placeholder="Pilih 1 atau beberapa program..."
                options={PROGRAM_BRANCH_OPTIONS.flatMap((g) => g.options)}
                onChange={(vals) => {
                  const list = Array.isArray(vals) ? vals : [];
                  const first = list[0] || '';
                  const isPrivat = first.toLowerCase().startsWith('privat');
                  setForm((f) => ({
                    ...f,
                    program_pilihan: list,
                    program_nama: first,
                    skema_bayar: first ? (isPrivat ? 'per_pertemuan' : 'bulanan') : f.skema_bayar,
                  }));
                }}
              />
            </FormField>
            <FormField label="Mapel yang Diikuti (Opsional, Bisa > 1)">
              <AppSelect
                isMulti
                value={form.mapel_pilihan}
                placeholder="Pilih mapel..."
                options={MAPEL_OPTIONS.map((m) => ({ value: m, label: m }))}
                onChange={(vals) => setForm((f) => ({ ...f, mapel_pilihan: Array.isArray(vals) ? vals : [] }))}
              />
            </FormField>
            <FormField label="Kelas yang Diikuti (Bisa Lebih dari 1)">
              <AppSelect
                isMulti
                value={form.kelas_ids}
                placeholder="Pilih 1 atau beberapa kelas..."
                options={classes.map((k) => ({
                  value: Number(k.id),
                  label: `${k.nama_kelas} (${k.terisi}/${k.kapasitas_maksimal})`,
                }))}
                onChange={(vals) => {
                  const selectedIds = Array.isArray(vals) ? vals : [];
                  const autoBiaya = classes
                    .filter((c) => selectedIds.includes(Number(c.id)))
                    .reduce((acc, c) => {
                      const jList = Array.isArray(c.jadwal_list) ? c.jadwal_list : [];
                      const sumJadwal = jList.reduce((s, j) => s + Number(j.biaya_les || 0), 0);
                      return acc + (sumJadwal > 0 ? sumJadwal : Number(c.biaya_les || 0));
                    }, 0);
                  setForm((f) => ({
                    ...f,
                    kelas_ids: selectedIds,
                    kelas_id: selectedIds.length > 0 ? selectedIds[0] : '',
                    spp_nominal: autoBiaya > 0 ? autoBiaya : f.spp_nominal,
                  }));
                }}
              />
            </FormField>
            <FormField label="Asal Sekolah">
              <input
                type="text"
                placeholder="cth: SMAN 1 Kencong"
                className={inputClass}
                value={form.asal_sekolah}
                onChange={(e) => setForm((f) => ({ ...f, asal_sekolah: e.target.value }))}
              />
            </FormField>
            <FormField label="No WhatsApp Siswa" required>
              <input
                type="text"
                placeholder="0812..."
                className={inputClass}
                value={form.no_hp_siswa}
                onChange={(e) => setForm((f) => ({ ...f, no_hp_siswa: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="No WhatsApp Orangtua (Opsional)">
              <input
                type="text"
                placeholder="0812... (boleh kosong)"
                className={inputClass}
                value={form.no_hp_ortu}
                onChange={(e) => setForm((f) => ({ ...f, no_hp_ortu: e.target.value }))}
              />
            </FormField>
            <FormField label="Skema Pembayaran">
              <AppSelect
                value={form.skema_bayar}
                onChange={(val) => setForm((f) => ({ ...f, skema_bayar: val }))}
                options={[
                  { value: 'bulanan', label: 'Regular (Setiap Bulan)' },
                  { value: 'per_pertemuan', label: 'Privat (Setiap Datang Les)' },
                ]}
                isSearchable={false}
              />
            </FormField>
            <FormField label="Tautkan Akun Portal Ortu">
              <AsyncApiSelect
                endpoint={API_ENDPOINTS.USERS.LIST}
                params={{ role: 'ortu' }}
                value={form.ortu_user_id}
                placeholder="Cari akun ortu..."
                mapOption={(u) => ({ value: u.id, label: `${u.nama} (@${u.username})`, data: u })}
                onChange={(val) => setForm((f) => ({ ...f, ortu_user_id: val }))}
              />
            </FormField>
            <FormField label="Tanggal Mulai Belajar" required>
              <AppDatePicker
                value={form.tanggal_mulai}
                required
                onChange={(val) => {
                  const day = val ? Math.min(28, Math.max(1, parseInt(val.split('-')[2], 10) || 10)) : 10;
                  setForm((f) => ({ ...f, tanggal_mulai: val, tanggal_jatuh_tempo: day }));
                }}
              />
            </FormField>
            <FormField label="Tanggal Jatuh Tempo SPP (Tiap Bulan)">
              <input
                type="number"
                min={1}
                max={28}
                className={inputClass}
                value={form.tanggal_jatuh_tempo}
                onChange={(e) => setForm((f) => ({ ...f, tanggal_jatuh_tempo: e.target.value }))}
              />
            </FormField>
            <FormField label="Total Biaya Les (Rp)" required>
              <input
                type="text"
                placeholder="Otomatis dari kelas atau isi manual..."
                className={inputClass}
                value={formatRibuanInput(form.spp_nominal)}
                onChange={(e) => setForm((f) => ({ ...f, spp_nominal: parseRibuanInput(e.target.value) }))}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Status Siswa">
              <AppSelect
                value={form.status}
                onChange={(val) => setForm((f) => ({ ...f, status: val }))}
                options={[
                  { value: 'aktif', label: 'Aktif' },
                  { value: 'cuti', label: 'Cuti' },
                  { value: 'lulus', label: 'Lulus' },
                  { value: 'nonaktif', label: 'Nonaktif' },
                ]}
              />
            </FormField>
            <FormField label="Alamat">
              <input
                type="text"
                className={inputClass}
                value={form.alamat}
                onChange={(e) => setForm((f) => ({ ...f, alamat: e.target.value }))}
              />
            </FormField>
          </div>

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
              className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Siswa'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
