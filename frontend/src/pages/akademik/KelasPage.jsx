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
import { useKategoriProgram } from '@/hooks/useKategoriProgram';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost, requestPut } from '@/utils/request';
import { formatJam, formatRupiah } from '@/utils/format';

const HARI_OPTIONS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const MAPEL_OPTIONS = [
  'Math',
  'IPAS',
  'B.Inggris',
  'IPA',
  'IPS',
  'Fisika',
  'Kimia',
  'Biologi',
  'Ekonomi',
  'TKA',
  'SNBT',
  'All Mapel',
];

const EMPTY_JADWAL_ROW = {
  hari: 'Senin',
  jam_mulai: '15:30',
  jam_selesai: '17:00',
  mapel: 'Math',
  ruangan: 'Ruang 1',
  guru_id: '',
  honor_khusus: '',
};

const INITIAL_FORM = {
  nama_kelas: '',
  program_id: '',
  guru_id: '',
  kategori: 'baca',
  kapasitas_maksimal: 15,
  hari: 'Senin',
  jam_mulai: '09:00',
  jam_selesai: '10:30',
  ruangan: 'Ruang 1',
  tarif_honor: '',
  tarif_honor_batal: '',
  biaya_les: '',
  jadwal_list: [{ ...EMPTY_JADWAL_ROW }],
  status: 'aktif',
};

export function KelasPage() {
  const { kategoriOptions, getKapasitasDefault, getKategoriLabel } = useKategoriProgram();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);

  const [programs, setPrograms] = useState([]);
  const [gurus, setGurus] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const fetchRefs = useCallback(async () => {
    try {
      const [pRes, gRes] = await Promise.all([
        requestGet(API_ENDPOINTS.PROGRAM.LIST, { limit: 100 }),
        requestGet(API_ENDPOINTS.GURU.LIST, { limit: 100, status: 'aktif' }),
      ]);
      setPrograms(pRes.data || []);
      setGurus(gRes.data || []);
    } catch {
      // Ignore
    }
  }, []);

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      try {
        const res = await requestGet(API_ENDPOINTS.KELAS.LIST, { page, limit, search: debouncedSearch });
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
    fetchRefs();
  }, [fetchRefs]);

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...INITIAL_FORM, program_id: programs[0]?.id || '' });
    setModalOpen(true);
  };

  const openEdit = (r) => {
    setEditing(r);
    setForm({
      nama_kelas: r.nama_kelas,
      program_id: r.program_id,
      guru_id: r.guru_id || '',
      kategori: r.kategori,
      kapasitas_maksimal: r.kapasitas_maksimal,
      hari: r.hari,
      jam_mulai: formatJam(r.jam_mulai),
      jam_selesai: formatJam(r.jam_selesai),
      ruangan: r.ruangan || 'Ruang 1',
      tarif_honor: r.tarif_honor != null ? Number(r.tarif_honor) : '',
      tarif_honor_batal: r.tarif_honor_batal != null ? Number(r.tarif_honor_batal) : '',
      biaya_les: r.biaya_les != null ? Number(r.biaya_les) : '',
      jadwal_list:
        Array.isArray(r.jadwal_list) && r.jadwal_list.length > 0
          ? r.jadwal_list.map((j) => ({
              hari: j.hari || 'Senin',
              jam_mulai: formatJam(j.jam_mulai),
              jam_selesai: formatJam(j.jam_selesai),
              mapel: j.mapel || 'Math',
              ruangan: j.ruangan || 'Ruang 1',
              guru_id: j.guru_id || '',
              honor_khusus: j.honor_khusus != null ? Number(j.honor_khusus) : '',
            }))
          : [
              {
                hari: r.hari || 'Senin',
                jam_mulai: formatJam(r.jam_mulai),
                jam_selesai: formatJam(r.jam_selesai),
                mapel: 'Math',
                ruangan: r.ruangan || 'Ruang 1',
                guru_id: r.guru_id || '',
                honor_khusus: r.tarif_honor != null ? Number(r.tarif_honor) : '',
              },
            ],
      status: r.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await requestPut(API_ENDPOINTS.KELAS.DETAIL(editing.id), form);
        toast.success('Kelas diperbarui');
      } else {
        await requestPost(API_ENDPOINTS.KELAS.LIST, form);
        toast.success('Kelas ditambahkan');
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
      key: 'nama_kelas',
      label: 'Kelas',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_kelas}</p>
          <p className="text-xs text-slate-500">
            {r.nama_program}
            {r.tarif_honor ? ` • Honor: ${formatRupiah(r.tarif_honor)}` : ''}
          </p>
        </div>
      ),
    },
    { key: 'kategori', label: 'Kategori', render: (r) => <StatusBadge status={r.kategori} label={getKategoriLabel(r.kategori)} /> },
    {
      key: 'kapasitas',
      label: 'Terisi / Maks',
      render: (r) => (
        <span className="font-bold tabular-nums">
          {r.terisi} / {r.kapasitas_maksimal} siswa
        </span>
      ),
    },
    {
      key: 'jadwal',
      label: 'Jadwal & Ruang',
      render: (r) => (
        <div>
          <p className="text-slate-800">{r.hari}</p>
          <p className="text-xs text-slate-500 tabular-nums">
            {formatJam(r.jam_mulai)} - {formatJam(r.jam_selesai)} • {r.ruangan}
          </p>
        </div>
      ),
    },
    { key: 'nama_guru', label: 'Tentor Wali' },
    {
      key: 'aksi',
      label: 'Aksi',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button type="button" onClick={() => openEdit(r)} className="p-1.5 rounded-lg text-slate-500 hover:text-[#EA580C] hover:bg-amber-50">
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              confirmToast({
                title: 'Hapus Kelas',
                message: `Hapus kelas ${r.nama_kelas}?`,
                onConfirm: async () => {
                  await requestDelete(API_ENDPOINTS.KELAS.DETAIL(r.id));
                  toast.success('Kelas dihapus');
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
    <Layout title="Data Kelas">
      <PageHeader
        title="Data Kelas"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Tambah Kelas
          </button>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari kelas, hari, guru..."
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Kelas' : 'Tambah Kelas'} size="full">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Nama Kelas" required>
              <input
                type="text"
                className={inputClass}
                value={form.nama_kelas}
                onChange={(e) => setForm((f) => ({ ...f, nama_kelas: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Program" required>
              <AsyncApiSelect
                endpoint={API_ENDPOINTS.PROGRAM.LIST}
                params={{ status: 'aktif' }}
                value={form.program_id}
                selectedLabel={editing?.nama_program}
                isClearable={false}
                placeholder="Cari program..."
                mapOption={(p) => ({ value: p.id, label: p.nama_program, data: p })}
                onChange={(val, prog) =>
                  setForm((f) => ({
                    ...f,
                    program_id: val,
                    kategori: prog?.kategori || f.kategori,
                    kapasitas_maksimal: prog?.kapasitas_default || getKapasitasDefault(prog?.kategori || f.kategori),
                  }))
                }
              />
            </FormField>
            <FormField label="Kategori Kelas" required>
              <AppSelect
                value={form.kategori}
                onChange={(val) =>
                  setForm((f) => ({
                    ...f,
                    kategori: val,
                    kapasitas_maksimal: getKapasitasDefault(val),
                  }))
                }
                options={kategoriOptions}
              />
            </FormField>
            <FormField label="Kapasitas Maksimal" required>
              <input
                type="number"
                min={1}
                className={inputClass}
                value={form.kapasitas_maksimal}
                onChange={(e) => setForm((f) => ({ ...f, kapasitas_maksimal: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Tentor Wali">
              <AsyncApiSelect
                endpoint={API_ENDPOINTS.GURU.LIST}
                params={{ status: 'aktif' }}
                value={form.guru_id}
                selectedLabel={editing?.nama_guru}
                placeholder="Cari nama tentor..."
                mapOption={(g) => ({ value: g.id, label: g.nama, data: g })}
                onChange={(val) => setForm((f) => ({ ...f, guru_id: val }))}
              />
            </FormField>
            <FormField label="Ruangan">
              <input
                type="text"
                className={inputClass}
                value={form.ruangan}
                onChange={(e) => setForm((f) => ({ ...f, ruangan: e.target.value }))}
              />
            </FormField>
            <FormField label="Hari" required>
              <input
                type="text"
                className={inputClass}
                value={form.hari}
                onChange={(e) => setForm((f) => ({ ...f, hari: e.target.value }))}
                required
              />
            </FormField>
            <div className="grid grid-cols-2 gap-2">
              <FormField label="Jam Mulai" required>
                <input
                  type="time"
                  className={inputClass}
                  value={form.jam_mulai}
                  onChange={(e) => setForm((f) => ({ ...f, jam_mulai: e.target.value }))}
                  required
                />
              </FormField>
              <FormField label="Jam Selesai" required>
                <input
                  type="time"
                  className={inputClass}
                  value={form.jam_selesai}
                  onChange={(e) => setForm((f) => ({ ...f, jam_selesai: e.target.value }))}
                  required
                />
              </FormField>
            </div>
            <FormField label="Biaya Les (Rp)">
              <input
                type="number"
                min="0"
                placeholder="Biaya les siswa"
                className={inputClass}
                value={form.biaya_les}
                onChange={(e) => setForm((f) => ({ ...f, biaya_les: e.target.value }))}
              />
            </FormField>
            <FormField label="Honor Khusus Kelas / Sesi (Opsional)">
              <input
                type="number"
                min="0"
                placeholder="Kosongkan untuk ikut tarif jenjang tentor"
                className={inputClass}
                value={form.tarif_honor}
                onChange={(e) => setForm((f) => ({ ...f, tarif_honor: e.target.value }))}
              />
            </FormField>
            <FormField label="Honor Jika Siswa Tdk Hadir (Opsional)">
              <input
                type="number"
                min="0"
                placeholder="Default: Rp 10.000 / tarif jenjang"
                className={inputClass}
                value={form.tarif_honor_batal}
                onChange={(e) => setForm((f) => ({ ...f, tarif_honor_batal: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="border border-slate-200 rounded-2xl p-3.5 space-y-2.5 bg-slate-50/50">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-800">Jadwal, Mapel &amp; Tentor (Maks. 7 Pilihan)</p>
                <p className="text-[11px] text-slate-500">Isi jadwal per hari agar 1 kelas dapat memiliki beberapa mapel &amp; tentor.</p>
              </div>
              {(form.jadwal_list || []).length < 7 && (
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      jadwal_list: [...(f.jadwal_list || []), { ...EMPTY_JADWAL_ROW }],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-orange-200 text-[#EA580C] hover:bg-amber-50 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Jadwal
                </button>
              )}
            </div>
            <div className="space-y-2 overflow-x-auto">
              {(form.jadwal_list || []).map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center bg-white p-2 rounded-xl border border-slate-200 min-w-[720px]">
                  <div className="col-span-2">
                    <select
                      className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                      value={row.hari}
                      onChange={(e) => {
                        const next = [...form.jadwal_list];
                        next[idx] = { ...next[idx], hari: e.target.value };
                        setForm((f) => ({ ...f, jadwal_list: next }));
                      }}
                    >
                      {HARI_OPTIONS.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2 flex gap-1">
                    <input
                      type="time"
                      className="w-full px-1.5 py-1.5 text-xs rounded-lg border border-slate-200"
                      value={row.jam_mulai}
                      onChange={(e) => {
                        const next = [...form.jadwal_list];
                        next[idx] = { ...next[idx], jam_mulai: e.target.value };
                        setForm((f) => ({ ...f, jadwal_list: next }));
                      }}
                    />
                    <input
                      type="time"
                      className="w-full px-1.5 py-1.5 text-xs rounded-lg border border-slate-200"
                      value={row.jam_selesai}
                      onChange={(e) => {
                        const next = [...form.jadwal_list];
                        next[idx] = { ...next[idx], jam_selesai: e.target.value };
                        setForm((f) => ({ ...f, jadwal_list: next }));
                      }}
                    />
                  </div>
                  <div className="col-span-2">
                    <select
                      className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                      value={row.mapel}
                      onChange={(e) => {
                        const next = [...form.jadwal_list];
                        next[idx] = { ...next[idx], mapel: e.target.value };
                        setForm((f) => ({ ...f, jadwal_list: next }));
                      }}
                    >
                      {MAPEL_OPTIONS.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <input
                      type="text"
                      placeholder="Ruang 1"
                      className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200"
                      value={row.ruangan}
                      onChange={(e) => {
                        const next = [...form.jadwal_list];
                        next[idx] = { ...next[idx], ruangan: e.target.value };
                        setForm((f) => ({ ...f, jadwal_list: next }));
                      }}
                    />
                  </div>
                  <div className="col-span-2">
                    <select
                      className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                      value={row.guru_id}
                      onChange={(e) => {
                        const next = [...form.jadwal_list];
                        next[idx] = { ...next[idx], guru_id: e.target.value };
                        setForm((f) => ({ ...f, jadwal_list: next }));
                      }}
                    >
                      <option value="">Pilih Tentor...</option>
                      {gurus.map((g) => (
                        <option key={g.id} value={g.id}>{g.nama}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-1">
                    <input
                      type="number"
                      min="0"
                      placeholder="Honor"
                      className="w-full px-1.5 py-1.5 text-xs rounded-lg border border-slate-200"
                      value={row.honor_khusus}
                      onChange={(e) => {
                        const next = [...form.jadwal_list];
                        next[idx] = { ...next[idx], honor_khusus: e.target.value };
                        setForm((f) => ({ ...f, jadwal_list: next }));
                      }}
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    {(form.jadwal_list || []).length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = form.jadwal_list.filter((_, i) => i !== idx);
                          setForm((f) => ({ ...f, jadwal_list: next }));
                        }}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold">
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
