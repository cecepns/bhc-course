import { useCallback, useEffect, useMemo, useState } from 'react';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { requestGet } from '@/utils/request';

const DEFAULT_KATEGORI = [
  { kode: 'baca', nama: 'Kelas Baca', kapasitas_default: 5 },
  { kode: 'bimbel', nama: 'Kelas Bimbel', kapasitas_default: 8 },
];

export function useKategoriProgram() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.KATEGORI_PROGRAM.LIST, {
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

  const sourceList = useMemo(() => (items.length > 0 ? items : DEFAULT_KATEGORI), [items]);

  const kategoriOptions = useMemo(
    () =>
      sourceList.map((k) => ({
        value: k.kode,
        label: `${k.nama} (Maks ${k.kapasitas_default})`,
        nama: k.nama,
        kapasitas_default: Number(k.kapasitas_default) || 5,
      })),
    [sourceList]
  );

  const kategoriFilterOptions = useMemo(
    () => [{ value: '', label: 'Semua Kategori' }, ...kategoriOptions],
    [kategoriOptions]
  );

  const getKapasitasDefault = useCallback(
    (kode) => {
      const found = sourceList.find((k) => k.kode === kode);
      if (found) return Number(found.kapasitas_default) || 5;
      return kode === 'bimbel' ? 8 : 5;
    },
    [sourceList]
  );

  const getKategoriLabel = useCallback(
    (kode) => {
      const found = sourceList.find((k) => k.kode === kode);
      return found ? found.nama : undefined;
    },
    [sourceList]
  );

  return {
    items: sourceList,
    loading,
    reload,
    kategoriOptions,
    kategoriFilterOptions,
    getKapasitasDefault,
    getKategoriLabel,
  };
}
