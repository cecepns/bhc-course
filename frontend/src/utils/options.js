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

export const PROGRAM_BRANCH_OPTIONS = [
  {
    label: 'Privat',
    options: [
      { value: 'Privat PAUD', label: 'Privat - PAUD', kategori: 'privat', jenjang: 'PAUD' },
      { value: 'Privat SD', label: 'Privat - SD', kategori: 'privat', jenjang: 'SD' },
      { value: 'Privat SMP', label: 'Privat - SMP', kategori: 'privat', jenjang: 'SMP' },
      { value: 'Privat SMA', label: 'Privat - SMA', kategori: 'privat', jenjang: 'SMA' },
      { value: 'Privat TKA', label: 'Privat - TKA', kategori: 'privat', jenjang: 'TKA' },
      { value: 'Privat SNBT', label: 'Privat - SNBT', kategori: 'privat', jenjang: 'SNBT' },
      { value: 'Privat Olimpiade', label: 'Privat - Olimpiade', kategori: 'privat', jenjang: 'Olimpiade' },
      { value: 'Privat Kedinasan', label: 'Privat - Kedinasan', kategori: 'privat', jenjang: 'Kedinasan' },
    ],
  },
  {
    label: 'Regular',
    options: [
      { value: 'Regular SD', label: 'Regular - SD', kategori: 'regular', jenjang: 'SD' },
      { value: 'Regular SMP', label: 'Regular - SMP', kategori: 'regular', jenjang: 'SMP' },
      { value: 'Regular SMA', label: 'Regular - SMA', kategori: 'regular', jenjang: 'SMA' },
      { value: 'Regular TKA', label: 'Regular - TKA', kategori: 'regular', jenjang: 'TKA' },
      { value: 'Regular SNBT', label: 'Regular - SNBT', kategori: 'regular', jenjang: 'SNBT' },
    ],
  },
];

export const MAPEL_OPTIONS = [
  'Math SD / SMP',
  'IPAS',
  'B.Inggris',
  'IPA',
  'IPS',
  'Math/MTL SMA',
  'Math SMA',
  'Matematika Tingkat Lanjut (MTL) SMA',
  'Fisika',
  'Kimia',
  'Biologi',
  'Ekonomi',
  'TKA',
  'SNBT',
  'Speaking',
  'Toefl',
  'Speaking/Toefl',
  'Story Telling',
  'Basic English',
  'All Mapel',
];
