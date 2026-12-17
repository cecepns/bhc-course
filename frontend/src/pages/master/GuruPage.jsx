import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, PasswordInput, inputClass } from '@/components/FormField';
import { AppSelect } from '@/components/AppSelect';
import { AppDatePicker } from '@/components/AppDatePicker';
import { useDebounce } from '@/hooks/useDebounce';
import { useJenjangMapel } from '@/hooks/useJenjangMapel';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { formatRupiah } from '@/utils/format';

const INITIAL_FORM = {
  nama: '',
  jabatan: 'Tentor Pengajar',
  no_hp: '',
  alamat: '',
  skema_gaji: 'per_pertemuan',
  tarif_gaji: 35000,
  tarif_jenjang: [],
  tanggal_gabung: new Date().toISOString().slice(0, 10),
  status: 'aktif',
  username: '',
  password: '',
};

export function GuruPage() {
  const { jenjangMapelOptions } = useJenjangMapel();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [skemaFilter, setSkemaFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.GURU.LIST, {
          page,
          limit,
          search: debouncedSearch,
          skema_gaji: skemaFilter,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, skemaFilter, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, skemaFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      nama: row.nama,
      jabatan: row.jabatan,
      no_hp: row.no_hp || '',
      alamat: row.alamat || '',
      skema_gaji: row.skema_gaji,
      tarif_gaji: row.tarif_gaji,
      tarif_jenjang: Array.isArray(row.tarif_jenjang)
        ? row.tarif_jenjang.map((t) => ({
            jenjang: t.jenjang,
            tarif: Number(t.tarif),
            tarif_tidak_hadir: t.tarif_tidak_hadir != null ? Number(t.tarif_tidak_hadir) : 10000,
          }))
        : [],
      tanggal_gabung: row.tanggal_gabung || '',
      status: row.status,
      username: row.username || '',
      password: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await requestPut(API_ENDPOINTS.GURU.DETAIL(editing.id), form);
        toast.success('Data tentor diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.GURU.LIST, form);
        toast.success('Tentor baru ditambahkan');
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
      title: 'Hapus Tentor',
      message: `Hapus data ${row.nama}?`,
      onConfirm: async () => {
        try {
          await requestDelete(API_ENDPOINTS.GURU.DETAIL(row.id));
          toast.success('Data tentor dihapus');
          fetchList(pagination.page, pagination.limit);
        } catch (err) {
          toast.error(getErrorMessage(err));
        }
      },
    });
  };

  const columns = [
    {
      key: 'nama',
      label: 'Tentor / Karyawan',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama}</p>
          <p className="text-xs text-slate-400 font-mono">
            {r.nip} {r.username ? `• @${r.username}` : ''}
          </p>
        </div>
      ),
    },
    { key: 'jabatan', label: 'Jabatan' },
    { key: 'no_hp', label: 'No. HP / WA' },
    {
      key: 'skema_gaji',
      label: 'Skema & Tarif Honor',
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge status={r.skema_gaji} />
          <p className="text-xs font-bold text-slate-800 tabular-nums">
            Default: {formatRupiah(r.tarif_gaji)} / {r.skema_gaji === 'harian' ? 'hari' : 'pertemuan'}
          </p>
          {Array.isArray(r.tarif_jenjang) && r.tarif_jenjang.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {r.tarif_jenjang.map((t) => (
                <span
                  key={t.id || t.jenjang}
                  className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-semibold text-orange-800 tabular-nums"
                >
                  {t.jenjang}: {formatRupiah(t.tarif)}
                </span>
              ))}
            </div>
          )}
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
    <Layout title="Data Tentor">
      <PageHeader
        title="Data Tentor & Karyawan"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Tambah Tentor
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
        searchPlaceholder="Cari nama, NIP, jabatan..."
        filters={
          <div className="w-44">
            <AppSelect
              value={skemaFilter}
              onChange={(val) => setSkemaFilter(val)}
              options={[
                { value: '', label: 'Semua Skema Gaji' },
                { value: 'harian', label: 'Harian' },
                { value: 'per_pertemuan', label: 'Per Pertemuan' },
              ]}
            />
          </div>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Data Tentor' : 'Tambah Tentor Baru'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Nama Lengkap" required>
            <input
              type="text"
              className={inputClass}
              value={form.nama}
              onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Jabatan" required>
              <input
                type="text"
                className={inputClass}
                value={form.jabatan}
                onChange={(e) => setForm((f) => ({ ...f, jabatan: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="No. HP / WA">
              <input
                type="text"
                className={inputClass}
                value={form.no_hp}
                onChange={(e) => setForm((f) => ({ ...f, no_hp: e.target.value }))}
              />
            </FormField>
            <FormField label="Skema Perhitungan Gaji" required>
              <AppSelect
                value={form.skema_gaji}
                onChange={(val) => setForm((f) => ({ ...f, skema_gaji: val }))}
                options={[
                  { value: 'per_pertemuan', label: 'Per Pertemuan' },
                  { value: 'harian', label: 'Harian' },
                ]}
              />
            </FormField>
            <FormField label={form.skema_gaji === 'harian' ? 'Tarif Default / Hari (Rp)' : 'Tarif Default / Pertemuan (Rp)'} required>
              <input
                type="number"
                className={inputClass}
                value={form.tarif_gaji}
                onChange={(e) => setForm((f) => ({ ...f, tarif_gaji: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Tanggal Gabung">
              <AppDatePicker
                value={form.tanggal_gabung}
                onChange={(val) => setForm((f) => ({ ...f, tanggal_gabung: val }))}
              />
            </FormField>
            <FormField label="Status">
              <AppSelect
                value={form.status}
                onChange={(val) => setForm((f) => ({ ...f, status: val }))}
                options={[
                  { value: 'aktif', label: 'Aktif' },
                  { value: 'nonaktif', label: 'Nonaktif' },
                ]}
              />
            </FormField>
          </div>

          {/* Multi-Tarif Honor per Jenjang / Program */}
          <div className="p-3.5 rounded-2xl border border-amber-200 bg-amber-50/40 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-800">Tarif Honor Berbeda per Jenjang / Program (Opsional)</p>
                <p className="text-[11px] text-slate-500">
                  Cukup 1 nama tentor — sistem otomatis memilih tarif sesuai jenjang kelas yang diajar (mis. SD, SMP, SMA, MEC, SNBT)
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    tarif_jenjang: [...(f.tarif_jenjang || []), { jenjang: '', tarif: '', tarif_tidak_hadir: 10000 }],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-orange-200 text-[#EA580C] hover:bg-amber-50 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Tarif Jenjang
              </button>
            </div>

            <datalist id="tarif-jenjang-list">
              {jenjangMapelOptions.map((o) => (
                <option key={o.value} value={o.value} />
              ))}
              <option value="SD" />
              <option value="SMP" />
              <option value="SMA" />
              <option value="MEC" />
              <option value="SNBT" />
              <option value="TKA" />
            </datalist>

            {(form.tarif_jenjang || []).length > 0 && (
              <div className="space-y-2">
                {form.tarif_jenjang.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-xl border border-slate-200">
                    <div className="col-span-12 sm:col-span-4">
                      <input
                        type="text"
                        list="tarif-jenjang-list"
                        placeholder="Jenjang (cth: SMA, MEC)"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200"
                        value={row.jenjang}
                        onChange={(e) => {
                          const next = [...form.tarif_jenjang];
                          next[idx] = { ...next[idx], jenjang: e.target.value };
                          setForm((f) => ({ ...f, tarif_jenjang: next }));
                        }}
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-4">
                      <input
                        type="number"
                        min="0"
                        placeholder="Honor (Rp)"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200"
                        value={row.tarif}
                        onChange={(e) => {
                          const next = [...form.tarif_jenjang];
                          next[idx] = { ...next[idx], tarif: e.target.value };
                          setForm((f) => ({ ...f, tarif_jenjang: next }));
                        }}
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-3">
                      <input
                        type="number"
                        min="0"
                        placeholder="Tdk hadir (Rp)"
                        title="Tarif jika siswa tidak hadir"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200"
                        value={row.tarif_tidak_hadir}
                        onChange={(e) => {
                          const next = [...form.tarif_jenjang];
                          next[idx] = { ...next[idx], tarif_tidak_hadir: e.target.value };
                          setForm((f) => ({ ...f, tarif_jenjang: next }));
                        }}
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          const next = form.tarif_jenjang.filter((_, i) => i !== idx);
                          setForm((f) => ({ ...f, tarif_jenjang: next }));
                        }}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Hapus baris"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {(!editing || !editing.username) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <FormField label={editing ? 'Buat Akun Login Tentor (Opsional)' : 'Buat Username Login (Opsional)'}>
                <input
                  type="text"
                  placeholder="cth: guru_nadya"
                  className={inputClass}
                  value={form.username}
                  onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                />
              </FormField>
              <FormField label="Password Awal">
                <PasswordInput
                  placeholder="Default: guru123"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                />
              </FormField>
            </div>
          )}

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
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
