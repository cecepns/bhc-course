import { NAMA_BULAN } from './format';

export const BULAN_OPTIONS = NAMA_BULAN.map((nama, idx) => ({
  value: idx + 1,
  label: nama,
}));

export const BULAN_ALL_OPTIONS = [
  { value: '', label: 'Semua Bulan' },
  ...BULAN_OPTIONS,
];

export const LIMIT_OPTIONS = [10, 25, 50, 100].map((v) => ({
  value: v,
  label: String(v),
}));
