import { useCallback, useEffect, useMemo, useState } from 'react';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { requestGet } from '@/utils/request';
import { JENJANG_OPTIONS } from '@/utils/options';

export function useJenjangMapel() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.JENJANG_MAPEL.LIST, {
        limit: 100,
        status: 'aktif',
      });
      setItems(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const jenjangMapelOptions = useMemo(() => {
    if (items.length === 0) return JENJANG_OPTIONS;
    return items.map((item) => ({
      value: item.nama,
      label: item.tipe === 'mapel' ? `${item.nama} (Mapel)` : item.nama,
      tipe: item.tipe,
    }));
  }, [items]);

  const jenjangMapelFilterOptions = useMemo(
    () => [{ value: '', label: 'Semua Jenjang & Mapel' }, ...jenjangMapelOptions],
    [jenjangMapelOptions]
  );

  const jenjangOnlyOptions = useMemo(() => {
    const filtered = items.filter((item) => item.tipe === 'jenjang');
    if (filtered.length === 0) return jenjangMapelOptions;
    return filtered.map((item) => ({ value: item.nama, label: item.nama }));
  }, [items, jenjangMapelOptions]);

  const mapelOnlyOptions = useMemo(
    () => items.filter((item) => item.tipe === 'mapel').map((item) => ({ value: item.nama, label: item.nama })),
    [items]
  );

  return {
    items,
    loading,
    reload,
    jenjangMapelOptions,
    jenjangMapelFilterOptions,
    jenjangOnlyOptions,
    mapelOnlyOptions,
  };
}
