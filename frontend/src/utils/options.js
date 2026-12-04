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

export const JENJANG_OPTIONS = [
  { value: 'TK', label: 'TK' },
  { value: 'TK-SD', label: 'TK - SD' },
  { value: 'SD', label: 'SD' },
  { value: 'SMP', label: 'SMP' },
  { value: 'SMA', label: 'SMA' },
  { value: 'Bahasa Inggris', label: 'Bahasa Inggris' },
  { value: 'Matematika', label: 'Matematika' },
  { value: 'TK-SMA', label: 'Semua Jenjang (TK - SMA)' },
];

export const JENJANG_FILTER_OPTIONS = [
  { value: '', label: 'Semua Jenjang & Mapel' },
  ...JENJANG_OPTIONS,
];
