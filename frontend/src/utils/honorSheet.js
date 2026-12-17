import { formatRupiah } from '@/utils/format';

export const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

/**
 * Formats YYYY-MM-DD into compact Indonesian short date like "3-Ags".
 */
export function formatTanggalPendekId(dateStr) {
  if (!dateStr) return '-';
  const raw = String(dateStr).slice(0, 10);
  const parts = raw.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return raw;
  const [, month, day] = parts;
  const mLabel = BULAN_SINGKAT[month - 1] || String(month);
  return `${day}-${mLabel}`;
}

/**
 * Resolves the Tentor subject/mapel header label from API metadata or session list.
 */
export function resolveMapelLabel(slip = {}) {
  if (slip.mapel_label) return slip.mapel_label;
  const fromSesi = [
    ...new Set(
      (Array.isArray(slip.rincian_sesi) ? slip.rincian_sesi : [])
        .map((s) => String(s?.nama_program || '').trim())
        .filter(Boolean)
    ),
  ];
  if (fromSesi.length > 0) return fromSesi.join(', ');
  const cleaned = String(slip.jabatan || '')
    .replace(/^tentor\s+/i, '')
    .replace(/^guru\s+/i, '')
    .trim();
  return cleaned || slip.jabatan || '-';
}

/**
 * Builds chronological session rows with blank Hari/Tanggal on consecutive sessions
 * sharing the same date, matching the client's spreadsheet format.
 */
export function buildHonorSheetRows(rincianSesi = []) {
  let prevDate = null;
  return (Array.isArray(rincianSesi) ? rincianSesi : []).map((item, idx) => {
    const tglKey = String(item?.tanggal || '').slice(0, 10);
    const isSameDate = Boolean(tglKey && prevDate && tglKey === prevDate);
    prevDate = tglKey || prevDate;

    const isTidakHadir = item?.status_sesi === 'siswa_tidak_hadir';
    const nominal = Number(item?.honor_nominal || 0);
    const keterangan =
      item?.keterangan ||
      (isTidakHadir ? `${item?.nama_kelas || '-'} (Siswa tdk hadir)` : item?.nama_kelas || '-');

    return {
      id: item?.id || idx,
      no: idx + 1,
      hariDisplay: isSameDate ? '' : item?.hari || '-',
      tanggalDisplay: isSameDate ? '' : formatTanggalPendekId(tglKey),
      nominal,
      nominalFormatted: formatRupiah(nominal),
      keterangan,
      isTidakHadir,
    };
  });
}

/**
 * Splits prepared session rows into 2 balanced left/right side-by-side columns
 * when there are at least 2 sessions.
 */
export function splitHonorSheetColumns(sheetRows = []) {
  if (sheetRows.length <= 1) {
    return {
      isTwoCol: false,
      pairedRows: sheetRows.map((left) => ({ left, right: null })),
    };
  }
  const half = Math.ceil(sheetRows.length / 2);
  const leftCol = sheetRows.slice(0, half);
  const rightCol = sheetRows.slice(half);
  return {
    isTwoCol: true,
    pairedRows: leftCol.map((left, i) => ({
      left,
      right: rightCol[i] || null,
    })),
  };
}
