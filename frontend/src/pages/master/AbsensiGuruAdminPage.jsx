import { useCallback, useEffect, useState } from 'react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { AppSelect } from '@/components/AppSelect';
import { BULAN_OPTIONS } from '@/utils/options';
import { useDebounce } from '@/hooks/useDebounce';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet } from '@/utils/request';
import { formatTanggal } from '@/utils/format';

export function AbsensiGuruAdminPage() {
  const now = new Date();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [statusKedisiplinan, setStatusKedisiplinan] = useState('');

  const fetchList = useCallback(
    async (page = 1, limit = pagination.limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await requestGet(API_ENDPOINTS.ABSENSI_GURU.LIST, {
          page,
          limit,
          search: debouncedSearch,
          bulan,
          tahun,
          status_kedisiplinan: statusKedisiplinan,
        });
        setRows(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, bulan, tahun, statusKedisiplinan, pagination.limit]
  );

  useEffect(() => {
    fetchList(1, pagination.limit);
  }, [debouncedSearch, bulan, tahun, statusKedisiplinan]);

  const columns = [
    {
      key: 'tanggal',
      label: 'Tanggal',
      render: (r) => <span className="font-medium text-slate-800">{formatTanggal(r.tanggal)}</span>,
    },
    {
      key: 'nama_guru',
      label: 'Tentor',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.nama_guru}</p>
          <p className="text-xs text-slate-400 font-mono">{r.nip}</p>
        </div>
      ),
    },
    {
      key: 'jam_datang',
      label: 'Jam Datang (Radius)',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 tabular-nums">
            {r.jam_datang ? String(r.jam_datang).slice(11, 16) : '-'}
          </p>
          <p className="text-xs text-slate-500">{r.jarak_datang_meter ?? '-'} m dari lokasi</p>
        </div>
      ),
    },
    {
      key: 'jam_pulang',
      label: 'Jam Pulang (Radius)',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 tabular-nums">
            {r.jam_pulang ? String(r.jam_pulang).slice(11, 16) : '-'}
          </p>
          <p className="text-xs text-slate-500">
            {r.jarak_pulang_meter != null ? `${r.jarak_pulang_meter} m dari lokasi` : 'Belum pulang'}
          </p>
        </div>
      ),
    },
    {
      key: 'status_kedisiplinan',
      label: 'Kedisiplinan',
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge status={r.status_kedisiplinan} />
          {r.menit_terlambat > 0 && (
            <p className="text-xs text-rose-600 font-medium">Terlambat {r.menit_terlambat} menit</p>
          )}
        </div>
      ),
    },
  ];

  return (
    <Layout title="Rekap Absensi Tentor">
      <PageHeader title="Rekap Absensi & Kedisiplinan Tentor" />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        error={error}
        onRetry={() => fetchList(pagination.page, pagination.limit)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama atau NIP tentor..."
        filters={
          <>
            <div className="w-36">
              <AppSelect options={BULAN_OPTIONS} value={bulan} onChange={(val) => setBulan(Number(val))} />
            </div>
            <input
              type="number"
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value))}
              className="w-24 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white"
            />
            <div className="w-40">
              <AppSelect
                value={statusKedisiplinan}
                onChange={(val) => setStatusKedisiplinan(val)}
                options={[
                  { value: '', label: 'Semua Status' },
                  { value: 'tepat_waktu', label: 'Tepat Waktu' },
                  { value: 'terlambat', label: 'Terlambat' },
                ]}
              />
            </div>
          </>
        }
        pagination={pagination}
        onPageChange={(p) => fetchList(p, pagination.limit)}
        onLimitChange={(l) => fetchList(1, l)}
      />
    </Layout>
  );
}
