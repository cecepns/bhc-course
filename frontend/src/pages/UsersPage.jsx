import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField, PasswordInput, inputClass } from '@/components/FormField';
import { AppSelect, AsyncApiSelect } from '@/components/AppSelect';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [roleFilter, setRoleFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ nama: '', username: '', email: '', no_hp: '', role: 'ortu', admin_level: 'admin_1', guru_id: '', password: '', status: 'aktif' });
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      try {
        const res = await requestGet(API_ENDPOINTS.USERS.LIST, { page, limit, search: debouncedSearch, role: roleFilter });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, roleFilter, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, roleFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await requestPut(API_ENDPOINTS.USERS.DETAIL(editing.id), form);
        toast.success('User diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.USERS.LIST, form);
        toast.success('User dibuat');
      }
      setModalOpen(false);
      fetchList(pagination.page, pagination.limit);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'nama',
      label: 'Pengguna',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama}</p>
          <p className="text-xs text-slate-400 font-mono">@{r.username}</p>
        </div>
      ),
    },
    { key: 'role', label: 'Role', render: (r) => <StatusBadge status={r.role} /> },
    { key: 'no_hp', label: 'No. HP / WA', render: (r) => r.no_hp || '-' },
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
            onClick={() => {
              setEditing(r);
              setForm({ nama: r.nama, username: r.username, email: r.email || '', no_hp: r.no_hp || '', role: r.role, admin_level: r.admin_level || 'admin_1', guru_id: r.guru_id || '', password: '', status: r.status });
              setModalOpen(true);
            }}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#EA580C] hover:bg-amber-50"
          >
            <Pencil className="w-4 h-4" />
          </button>
          {r.id !== currentUser?.id && (
            <button
              type="button"
              onClick={() =>
                confirmToast({
                  title: 'Hapus User',
                  message: `Hapus akun @${r.username}?`,
                  onConfirm: async () => {
                    await requestDelete(API_ENDPOINTS.USERS.DETAIL(r.id));
                    toast.success('User dihapus');
                    fetchList(pagination.page, pagination.limit);
                  },
                })
              }
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <Layout title="Manajemen User">
      <PageHeader
        title="Manajemen User"
        actions={
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setForm({ nama: '', username: '', email: '', no_hp: '', role: 'ortu', password: '', status: 'aktif' });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Tambah User
          </button>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama atau username..."
        filters={
          <div className="w-44">
            <AppSelect
              value={roleFilter}
              onChange={(val) => setRoleFilter(val)}
              options={[
                { value: '', label: 'Semua Role' },
                { value: 'owner', label: 'Owner' },
                { value: 'admin', label: 'Admin' },
                { value: 'guru', label: 'Tentor' },
                { value: 'siswa', label: 'Siswa' },
                { value: 'ortu', label: 'Orang Tua' },
              ]}
            />
          </div>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit User' : 'Tambah User'} size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Nama Lengkap" required>
              <input type="text" className={inputClass} value={form.nama} onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))} required />
            </FormField>
            <FormField label="Username" required>
              <input type="text" className={inputClass} value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} disabled={Boolean(editing)} required />
            </FormField>
            <FormField label="Role" required>
              <AppSelect
                value={form.role}
                onChange={(val) => setForm((f) => ({ ...f, role: val }))}
                options={[
                  { value: 'ortu', label: 'Orang Tua' },
                  { value: 'siswa', label: 'Siswa' },
                  { value: 'guru', label: 'Tentor' },
                  { value: 'admin', label: 'Admin' },
                  ...(currentUser?.role === 'owner' ? [{ value: 'owner', label: 'Owner' }] : []),
                ]}
              />
            </FormField>
            <FormField label="No. HP / WA">
              <input type="text" className={inputClass} value={form.no_hp} onChange={(e) => setForm((f) => ({ ...f, no_hp: e.target.value }))} />
            </FormField>
            <FormField label={editing ? 'Password Baru (Opsional)' : 'Password'} required={!editing}>
              <PasswordInput value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} required={!editing} />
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
            {form.role === 'admin' && (
              <FormField label="Level Admin">
                <AppSelect
                  value={form.admin_level || 'admin_1'}
                  onChange={(val) => setForm((f) => ({ ...f, admin_level: val }))}
                  options={[
                    { value: 'admin_1', label: 'Admin 1 (Full Akses)' },
                    { value: 'admin_2', label: 'Admin 2 (Khusus Siswa & Kelas)' },
                  ]}
                  isSearchable={false}
                />
              </FormField>
            )}
            {form.role === 'guru' && (
              <div className="col-span-2">
                <FormField label="Tautkan ke Data Tentor">
                  <AsyncApiSelect
                    endpoint={API_ENDPOINTS.GURU.LIST}
                    params={{ status: 'aktif' }}
                    value={form.guru_id}
                    selectedLabel={editing?.nama_guru}
                    placeholder="Cari nama tentor..."
                    mapOption={(g) => ({ value: g.id, label: `${g.nama} (${g.nip || 'Tentor'})`, data: g })}
                    onChange={(val) => setForm((f) => ({ ...f, guru_id: val }))}
                  />
                </FormField>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}

export function ProfilPage() {
  const { user, refreshProfile } = useAuth();
  const [form, setForm] = useState({ nama: user?.nama || '', email: user?.email || '', no_hp: user?.no_hp || '', password: '' });
  const [fotoFile, setFotoFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('nama', form.nama);
      fd.append('email', form.email || '');
      fd.append('no_hp', form.no_hp || '');
      if (form.password) fd.append('password', form.password);
      if (fotoFile) fd.append('foto', fotoFile);
      await requestPut(API_ENDPOINTS.AUTH.PROFILE, fd);
      await refreshProfile();
      toast.success('Profil berhasil diperbarui');
      setForm((f) => ({ ...f, password: '' }));
      setFotoFile(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout title="Profil Saya">
      <PageHeader title="Profil Akun" />
      <form onSubmit={handleSubmit} className="max-w-lg bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
        <FormField label="Foto Profil">
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFotoFile(e.target.files?.[0] || null)}
            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-amber-50 file:text-[#EA580C] hover:file:bg-amber-100"
          />
        </FormField>
        <FormField label="Nama Lengkap" required>
          <input type="text" className={inputClass} value={form.nama} onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))} required />
        </FormField>
        <FormField label="Email">
          <input type="email" className={inputClass} value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
        </FormField>
        <FormField label="No. HP / WhatsApp">
          <input type="text" className={inputClass} value={form.no_hp} onChange={(e) => setForm((f) => ({ ...f, no_hp: e.target.value }))} />
        </FormField>
        <FormField label="Ganti Password (Opsional)">
          <PasswordInput placeholder="Kosongkan jika tidak ingin mengubah" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
        </FormField>
        <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">
          {saving ? 'Menyimpan...' : 'Simpan Profil'}
        </button>
      </form>
    </Layout>
  );
}
