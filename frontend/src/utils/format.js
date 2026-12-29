export const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatRupiah(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatTanggal(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTanggalLengkap(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatJam(timeStr) {
  if (!timeStr) return '-';
  return String(timeStr).slice(0, 5);
}

export function renderTemplate(template, vars = {}) {
  if (!template) return '';
  return Object.entries(vars).reduce((acc, [key, val]) => {
    const regex = new RegExp(`\\{${key}\\}`, 'g');
    return acc.replace(regex, val ?? '');
  }, template);
}

export function normalizePhoneWa(phone) {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  } else if (!digits.startsWith('62')) {
    digits = `62${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone, message) {
  const waPhone = normalizePhoneWa(phone);
  return `https://wa.me/${waPhone}?text=${encodeURIComponent(message || '')}`;
}

export function getAssetUrl(path) {
  if (!path) return '';
  if (String(path).startsWith('http')) return path;
  const base = import.meta.env.VITE_ASSET_URL || 'https://api.kingcreativestudio.my.id/bhc-course';
  return `${base}${path}`;
}

export function toTitleCaseName(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .replace(/\b([a-z\u00C0-\u024F])/g, (char) => char.toUpperCase());
}

export function formatRibuanInput(val) {
  const digits = String(val ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

export function parseRibuanInput(val) {
  const digits = String(val ?? '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function haversineDistance(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}
