import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2, Users, CheckCircle2, AlertCircle } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { StatusBadge } from '@/components/StatusBadge';
import { confirmToast } from '@/components/ConfirmToast';
import { FormField } from '@/components/FormField';
import { AppSelect, AsyncApiSelect } from '@/components/AppSelect';
import { useKategoriProgram } from '@/hooks/useKategoriProgram';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestDelete, requestGet, requestPost } from '@/utils/request';
import { formatJam } from '@/utils/format';

export function JadwalKelasKosongPage() {
  const { kategoriFilterOptions, getKategoriLabel } = useKategoriProgram();
  const [tab, setTab] = useState('slot'); // 'slot' | 'jadwal'
  const [kelasList, setKelasList] = useState([]);
  const [loadingKelas, setLoadingKelas] = useState(true);
  const [kategoriFilter, setKategoriFilter] = useState('');
  const [tersediaOnly, setTersediaOnly] = useState(false);

  const [jadwalRows, setJadwalRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loadingJadwal, setLoadingJadwal] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);

  const [siswaList, setSiswaList] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ siswa_id: '', kelas_id: '' });
  const [saving, setSaving] = useState(false);

  const loadKelas = useCallback(async () => {
    setLoadingKelas(true);
    try {
      const res = await requestGet(API_ENDPOINTS.KELAS.LIST, {
        limit: 100,
        status: 'aktif',
        kategori: kategoriFilter,
        tersedia_saja: tersediaOnly ? 'true' : '',
      });
      const HARI_RANK = { senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, sabtu: 6, minggu: 7 };
      const getRank = (h) => {
        const lower = String(h || '').toLowerCase();
        for (const [k, v] of Object.entries(HARI_RANK)) {
          if (lower.includes(k)) return v;
        }
        return 99;
      };
      const sorted = [...(res.data || [])].sort((a, b) => {
        const d = getRank(a.hari) - getRank(b.hari);
        if (d !== 0) return d;
        return String(a.nama_guru || 'zzz').localeCompare(String(b.nama_guru || 'zzz'), 'id');
      });
      setKelasList(sorted);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingKelas(false);
    }
  }, [kategoriFilter, tersediaOnly]);

  const loadJadwal = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoadingJadwal(true);
      try {
        const res = await requestGet(API_ENDPOINTS.JADWAL.LIST, {
          page,
          limit,
          search: debouncedSearch,
          kategori: kategoriFilter,
        });
        setJadwalRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoadingJadwal(false);
      }
    },
    [debouncedSearch, kategoriFilter, pagination.limit]
  );

  const loadSiswa = useCallback(async () => {
    try {
      const res = await requestGet(API_ENDPOINTS.SISWA.LIST, { limit: 100, status: 'aktif' });
      setSiswaList(res.data || []);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    loadKelas();
  }, [loadKelas]);

  useEffect(() => {
    loadJadwal(1, pagination.limit);
  }, [debouncedSearch, kategoriFilter]);

  useEffect(() => {
    loadSiswa();
  }, [loadSiswa]);

  const openAssign = (kelasId = '') => {
    setForm({ siswa_id: '', kelas_id: kelasId ? String(kelasId) : '' });
    setModalOpen(true);
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await requestPost(API_ENDPOINTS.JADWAL.LIST, form);
      toast.success('Siswa berhasil ditempatkan ke kelas');
      setModalOpen(false);
      loadKelas();
      loadJadwal(pagination.page, pagination.limit);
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
          <p className="text-xs text-slate-400 font-mono">{r.nis}</p>
        </div>
      ),
    },
    {
      key: 'nama_kelas',
      label: 'Kelas',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-800">{r.nama_kelas}</p>
          <StatusBadge status={r.kategori} label={getKategoriLabel(r.kategori)} />
        </div>
      ),
    },
    { key: 'nama_guru', label: 'Guru' },
    {
      key: 'jadwal',
      label: 'Hari & Jam',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-800">{r.hari}</p>
          <p className="text-xs text-slate-500 tabular-nums">
            {formatJam(r.jam_mulai)} - {formatJam(r.jam_selesai)} ({r.ruangan})
          </p>
        </div>
      ),
    },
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
              title: 'Keluarkan dari Jadwal',
              message: `Hapus jadwal ${r.nama_siswa} dari ${r.nama_kelas}?`,
              onConfirm: async () => {
                await requestDelete(API_ENDPOINTS.JADWAL.DETAIL(r.id));
                toast.success('Jadwal dihapus');
                loadKelas();
                loadJadwal(pagination.page, pagination.limit);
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

  return (
    <Layout title="Jadwal & Slot Kelas Kosong">
      <PageHeader
        title="Jadwal Siswa & Cek Kelas Kosong"
        subtitle="Kapasitas maksimal: Kelas Baca 5 siswa • Kelas Bimbel 8 siswa"
        actions={
          <button
            type="button"
            onClick={() => openAssign()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Tempatkan Siswa
          </button>
        }
      />

      {/* Tabs & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200">
          <button
            type="button"
            onClick={() => setTab('slot')}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
              tab === 'slot' ? 'bg-[#EA580C] text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Slot Kelas Kosong ({kelasList.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('jadwal')}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
              tab === 'jadwal' ? 'bg-[#EA580C] text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Daftar Jadwal Siswa
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-48">
            <AppSelect
              value={kategoriFilter}
              onChange={(val) => setKategoriFilter(val)}
              options={kategoriFilterOptions}
            />
          </div>
          {tab === 'slot' && (
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={tersediaOnly}
                onChange={(e) => setTersediaOnly(e.target.checked)}
                className="rounded text-[#EA580C] focus:ring-[#EA580C]"
              />
              Hanya Kelas Tersedia
            </label>
          )}
        </div>
      </div>

      {tab === 'slot' ? (
        loadingKelas ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {kelasList.map((k) => {
              const terisi = Number(k.terisi || 0);
              const maks = Number(k.kapasitas_maksimal || 5);
              const sisa = Math.max(0, maks - terisi);
              const pct = Math.min(100, Math.round((terisi / maks) * 100));
              const isFull = sisa === 0;

              return (
                <div
                  key={k.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <StatusBadge status={k.kategori} label={getKategoriLabel(k.kategori)} />
                        <h3 className="text-base font-bold text-slate-900 mt-2">{k.nama_kelas}</h3>
                        <p className="text-xs text-slate-500">{k.nama_program}</p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                          isFull ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {isFull ? <AlertCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        {isFull ? 'Penuh' : `Sisa ${sisa} Kursi`}
                      </span>
                    </div>

                    <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                      <p>
                        <strong>Jadwal:</strong> {k.hari} ({formatJam(k.jam_mulai)} - {formatJam(k.jam_selesai)})
                      </p>
                      <p>
                        <strong>Guru:</strong> {k.nama_guru || '-'} • {k.ruangan}
                      </p>
                    </div>

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                        <span className="flex items-center gap-1 text-slate-600">
                          <Users className="w-3.5 h-3.5" />
                          Kapasitas
                        </span>
                        <span className="tabular-nums text-slate-900">
                          {terisi} / {maks} siswa
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isFull ? 'bg-rose-500' : 'bg-emerald-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isFull}
                    onClick={() => openAssign(k.id)}
                    className="mt-4 w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-[#EA580C] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition-colors"
                  >
                    {isFull ? 'Kelas Sudah Penuh' : 'Daftarkan Siswa ke Kelas Ini'}
                  </button>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <DataTable
          columns={columns}
          data={jadwalRows}
          loading={loadingJadwal}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Cari nama siswa, kelas, hari..."
          pagination={pagination}
          onPageChange={(p) => loadJadwal(p, pagination.limit)}
          onLimitChange={(l) => loadJadwal(1, l)}
        />
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tempatkan Siswa ke Kelas" size="sm">
        <form onSubmit={handleAssign} className="space-y-4">
          <FormField label="Pilih Siswa" required>
            <AsyncApiSelect
              endpoint={API_ENDPOINTS.SISWA.LIST}
              params={{ status: 'aktif' }}
              value={form.siswa_id}
              isClearable={false}
              placeholder="Cari nama atau NIS siswa..."
              mapOption={(s) => ({ value: s.id, label: `${s.nama_siswa} (${s.nis})`, data: s })}
              onChange={(val) => setForm((f) => ({ ...f, siswa_id: val }))}
            />
          </FormField>

          <FormField label="Pilih Kelas Tersedia" required>
            <AsyncApiSelect
              endpoint={API_ENDPOINTS.KELAS.LIST}
              params={{ status: 'aktif' }}
              value={form.kelas_id}
              isClearable={false}
              placeholder="Cari nama kelas..."
              mapOption={(k) => ({
                value: k.id,
                label: `${k.nama_kelas} (${k.terisi}/${k.kapasitas_maksimal}) ${Number(k.sisa_kursi) <= 0 ? '[PENUH]' : ''}`,
                isDisabled: Number(k.sisa_kursi) <= 0,
                data: k,
              })}
              onChange={(val) => setForm((f) => ({ ...f, kelas_id: val }))}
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
              className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
