import { formatRupiah } from './format';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function parsePlan(str) {
  try {
    const arr = JSON.parse(str || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function getPaketTheme(durasi) {
  const d = Number(durasi || 1);
  if (d >= 12) {
    return {
      headerBg: '#B45309',
      accent: '#7C1248',
      border: '#F59E0B',
      softBg: '#FFFBEB',
      softBorder: '#FDE68A',
      badgeBg: '#FEF3C7',
      badgeText: '#92400E',
      headerTailwind: 'from-amber-500 to-amber-600',
      borderTailwind: 'border-amber-300',
      softTailwind: 'bg-amber-50/70 border-amber-200',
      priceTailwind: 'text-amber-700',
    };
  }
  if (d >= 6) {
    return {
      headerBg: '#1D4ED8',
      accent: '#1D4ED8',
      border: '#60A5FA',
      softBg: '#EFF6FF',
      softBorder: '#BFDBFE',
      badgeBg: '#DBEAFE',
      badgeText: '#1E40AF',
      headerTailwind: 'from-blue-600 to-blue-700',
      borderTailwind: 'border-blue-300',
      softTailwind: 'bg-blue-50/70 border-blue-200',
      priceTailwind: 'text-blue-700',
    };
  }
  if (d >= 3) {
    return {
      headerBg: '#EA580C',
      accent: '#C2410C',
      border: '#FB923C',
      softBg: '#FFF7ED',
      softBorder: '#FED7AA',
      badgeBg: '#FFEDD5',
      badgeText: '#9A3412',
      headerTailwind: 'from-orange-500 to-orange-600',
      borderTailwind: 'border-orange-300',
      softTailwind: 'bg-orange-50/70 border-orange-200',
      priceTailwind: 'text-orange-600',
    };
  }
  return {
    headerBg: '#15803D',
    accent: '#15803D',
    border: '#4ADE80',
    softBg: '#F0FDF4',
    softBorder: '#BBF7D0',
    badgeBg: '#DCFCE7',
    badgeText: '#166534',
    headerTailwind: 'from-emerald-600 to-emerald-700',
    borderTailwind: 'border-emerald-300',
    softTailwind: 'bg-emerald-50/70 border-emerald-200',
    priceTailwind: 'text-emerald-700',
  };
}

function drawPaketBox(ctx, paket, x, y, w, h, compact = false) {
  const theme = getPaketTheme(paket.durasi_bulan);
  const plan = parsePlan(paket.rencana_cicilan_default);
  const normalTotal =
    Number(paket.spp_normal_per_bulan) * Number(paket.durasi_bulan) +
    Number(paket.biaya_pendaftaran_default);
  const savings = Math.max(0, normalTotal - Number(paket.total_paket_baru));

  // Card background + shadow
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Top Header Ribbon
  const ribbonH = compact ? 74 : 96;
  ctx.save();
  drawRoundedRect(ctx, x, y, w, ribbonH, 22);
  ctx.clip();
  ctx.fillStyle = theme.headerBg;
  ctx.fillRect(x, y, w, ribbonH);
  ctx.restore();
  ctx.fillStyle = theme.headerBg;
  ctx.fillRect(x, y + ribbonH - 18, w, 18);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${compact ? 26 : 34}px "Plus Jakarta Sans", -apple-system, sans-serif`;
  ctx.fillText(String(paket.nama_paket || '').toUpperCase(), x + w / 2, y + (compact ? 38 : 48));

  if (paket.badge) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.font = `700 ${compact ? 14 : 18}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(String(paket.badge).toUpperCase(), x + w / 2, y + (compact ? 61 : 76));
  }

  let curY = y + ribbonH + (compact ? 32 : 46);

  // Normal Price Strikethrough + Promo Price
  if (savings > 0) {
    const oldText = formatRupiah(normalTotal);
    ctx.font = `600 ${compact ? 18 : 24}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(oldText, x + w / 2, curY);
    const tw = ctx.measureText(oldText).width;
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - tw / 2 - 6, curY - 6);
    ctx.lineTo(x + w / 2 + tw / 2 + 6, curY - 6);
    ctx.stroke();
    curY += compact ? 42 : 56;
  } else {
    curY += compact ? 14 : 20;
  }

  ctx.fillStyle = theme.accent;
  ctx.font = `800 ${compact ? 42 : 58}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(formatRupiah(paket.total_paket_baru), x + w / 2, curY);

  if (savings > 0) {
    curY += compact ? 30 : 38;
    const pillText = `HEMAT ${formatRupiah(savings)} (${paket.diskon_spp_persen}% SPP)`;
    ctx.font = `700 ${compact ? 13 : 16}px "Plus Jakarta Sans", sans-serif`;
    const pw = ctx.measureText(pillText).width + 28;
    const ph = compact ? 26 : 32;
    drawRoundedRect(ctx, x + w / 2 - pw / 2, curY - ph + 7, pw, ph, ph / 2);
    ctx.fillStyle = '#FEE2E2';
    ctx.fill();
    ctx.fillStyle = '#B91C1C';
    ctx.fillText(pillText, x + w / 2, curY);
  }

  // Checklist Details
  curY += compact ? 36 : 50;
  const left = x + (compact ? 24 : 44);
  ctx.textAlign = 'left';
  const bullets = [
    `SPP ${paket.durasi_bulan} Bulan Setelah Diskon: ${formatRupiah(paket.harga_spp_paket)}`,
    `Pendaftaran + Media Belajar: ${formatRupiah(paket.biaya_pendaftaran_default)}`,
    'Modul Belajar & Worksheet Harian',
  ];

  for (const b of bullets) {
    ctx.fillStyle = theme.headerBg;
    ctx.font = `bold ${compact ? 15 : 20}px sans-serif`;
    ctx.fillText('✓', left, curY);

    ctx.fillStyle = '#1E293B';
    ctx.font = `600 ${compact ? 15 : 20}px "Plus Jakarta Sans", sans-serif`;
    const lines = wrapText(ctx, b, w - (compact ? 72 : 110));
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, left + (compact ? 22 : 28), curY + idx * (compact ? 20 : 26));
    });
    curY += lines.length * (compact ? 20 : 26) + (compact ? 10 : 14);
  }

  // Installment Plan Box
  const boxTop = y + h - (compact ? 128 : 175);
  const boxW = w - (compact ? 40 : 80);
  const boxX = x + (compact ? 20 : 40);
  const boxH = compact ? 106 : 142;

  drawRoundedRect(ctx, boxX, boxTop, boxW, boxH, 16);
  ctx.fillStyle = theme.softBg;
  ctx.fill();
  ctx.strokeStyle = theme.softBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.accent;
  ctx.font = `800 ${compact ? 14 : 18}px "Plus Jakarta Sans", sans-serif`;
  const cicilTitle =
    Number(paket.maks_cicilan) > 1
      ? `BISA DICICIL ${paket.maks_cicilan}X`
      : 'PEMBAYARAN 1 KALI (LUNAS)';
  ctx.fillText(cicilTitle, boxX + boxW / 2, boxTop + (compact ? 26 : 34));

  if (plan.length > 1) {
    const colW = (boxW - 24) / plan.length;
    plan.forEach((amt, idx) => {
      const cx = boxX + 12 + colW * idx + colW / 2;
      const pillW = colW - 10;
      const pillH = compact ? 56 : 74;
      const pillY = boxTop + (compact ? 38 : 50);
      drawRoundedRect(ctx, cx - pillW / 2, pillY, pillW, pillH, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = theme.softBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.font = `600 ${compact ? 12 : 15}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(`Cicilan ${idx + 1}`, cx, pillY + (compact ? 21 : 28));

      ctx.fillStyle = '#0F172A';
      ctx.font = `800 ${compact ? 14 : 19}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(formatRupiah(amt), cx, pillY + (compact ? 43 : 56));
    });
  } else {
    ctx.fillStyle = '#334155';
    ctx.font = `600 ${compact ? 15 : 19}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(`Total: ${formatRupiah(paket.total_paket_baru)}`, boxX + boxW / 2, boxTop + (compact ? 68 : 90));
  }
}

export async function generateSinglePaketFlyerBlob(paket, settings = {}) {
  const width = 1000;
  const height = 1220;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Warm promotional background
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#FFF8F3');
  grad.addColorStop(1, '#FFFDFB');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Decorative corners
  ctx.fillStyle = 'rgba(124, 18, 72, 0.06)';
  ctx.beginPath();
  ctx.arc(width, 0, 220, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, height, 200, 0, Math.PI * 2);
  ctx.fill();

  // Header Brand
  const logoSize = 96;
  try {
    const img = await loadImage('/logo.jpeg');
    ctx.save();
    drawRoundedRect(ctx, 56, 44, logoSize, logoSize, 20);
    ctx.clip();
    ctx.drawImage(img, 56, 44, logoSize, logoSize);
    ctx.restore();
  } catch {
    // Skip logo if unavailable
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7C1248';
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    String(settings.nama_lembaga || 'RUMAH BELAJAR ANAK HEBAT').toUpperCase(),
    width / 2 + 30,
    82
  );

  ctx.fillStyle = '#475569';
  ctx.font = 'italic 500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    '"Investasi pendidikan hari ini adalah hadiah terbaik untuk masa depan anak."',
    width / 2 + 30,
    114
  );

  // Program pill
  const progPillW = 540;
  drawRoundedRect(ctx, width / 2 - progPillW / 2, 160, progPillW, 42, 21);
  ctx.fillStyle = '#4C0D2E';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
  const jenjangLabel = String(paket.jenjang || 'TK - SD').toUpperCase();
  ctx.fillText(`PROGRAM ${jenjangLabel}  •  ${paket.badge || 'PAKET BELAJAR'}`, width / 2, 187);

  // Main Paket Card
  drawPaketBox(ctx, paket, 72, 232, width - 144, 780, false);

  // Important note
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    '*Diskon berlaku pada komponen SPP, tidak termasuk biaya Pendaftaran + Media Belajar.',
    width / 2,
    1050
  );

  // Bottom Contact Bar
  drawRoundedRect(ctx, 72, 1080, width - 144, 96, 20);
  ctx.fillStyle = '#7C1248';
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `Daftar & Konsultasi WA: ${settings.no_hp_lembaga || '0878-6836-5496'}`,
    width / 2,
    1122
  );
  ctx.fillStyle = '#FBCFE8';
  ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${settings.alamat_lembaga || 'Rumah Belajar Anak Hebat'} • Tempat Belajar & Bertumbuh Bersama`,
    width / 2,
    1154
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal membuat flyer paket'));
    }, 'image/png');
  });
}

export async function generateAllPaketFlyerBlob(pakets = [], settings = {}) {
  const list = pakets.slice(0, 4);
  const width = 1200;
  const height = 1520;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FFF9F5';
  ctx.fillRect(0, 0, width, height);

  // Header
  try {
    const img = await loadImage('/logo.jpeg');
    ctx.save();
    drawRoundedRect(ctx, 52, 36, 104, 104, 22);
    ctx.clip();
    ctx.drawImage(img, 52, 36, 104, 104);
    ctx.restore();
  } catch {
    // Ignore
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7C1248';
  ctx.font = '800 42px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PILIHAN PROGRAM BELAJAR TK - SD', width / 2 + 30, 82);

  ctx.fillStyle = '#334155';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${settings.nama_lembaga || 'Rumah Belajar Anak Hebat'}  •  Jadwal Belajar: Seminggu 3x`,
    width / 2 + 30,
    120
  );

  // 2x2 Grid
  const gap = 28;
  const cardW = (width - 104 - gap) / 2;
  const cardH = 560;
  const startY = 170;

  list.forEach((pkt, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 52 + col * (cardW + gap);
    const y = startY + row * (cardH + gap);
    drawPaketBox(ctx, pkt, x, y, cardW, cardH, true);
  });

  // Footer
  const footerY = startY + 2 * cardH + gap + 18;
  ctx.fillStyle = '#475569';
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    '*Diskon 5%, 10%, dan 17% berlaku pada komponen SPP, bukan biaya Pendaftaran + Media Belajar.',
    width / 2,
    footerY + 18
  );

  drawRoundedRect(ctx, 52, footerY + 42, width - 104, 92, 20);
  ctx.fillStyle = '#7C1248';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `Info & Pendaftaran WhatsApp: ${settings.no_hp_lembaga || '0878-6836-5496'}`,
    width / 2,
    footerY + 84
  );
  ctx.fillStyle = '#FBCFE8';
  ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${settings.alamat_lembaga || 'Rumah Belajar Anak Hebat'} • Tempat Belajar | Bertumbuh Bersama | Meraih Masa Depan`,
    width / 2,
    footerY + 114
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal membuat brosur paket'));
    }, 'image/png');
  });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadSinglePaketFlyer(paket, settings = {}) {
  const blob = await generateSinglePaketFlyerBlob(paket, settings);
  const safeName = String(paket.nama_paket || 'Paket').replace(/\s+/g, '-');
  triggerDownload(blob, `Flyer-${safeName}-Anak-Hebat.png`);
}

export async function copySinglePaketFlyer(paket, settings = {}) {
  if (!navigator.clipboard?.write || typeof window.ClipboardItem === 'undefined') {
    throw new Error('Browser tidak mendukung salin gambar (gunakan HTTPS / localhost atau Download Gambar)');
  }
  const item = new window.ClipboardItem({
    'image/png': generateSinglePaketFlyerBlob(paket, settings),
  });
  await navigator.clipboard.write([item]);
}

export async function downloadAllPaketFlyer(pakets, settings = {}) {
  const blob = await generateAllPaketFlyerBlob(pakets, settings);
  triggerDownload(blob, 'Brosur-Paket-SPP-Anak-Hebat.png');
}

export async function copyAllPaketFlyer(pakets, settings = {}) {
  if (!navigator.clipboard?.write || typeof window.ClipboardItem === 'undefined') {
    throw new Error('Browser tidak mendukung salin gambar (gunakan HTTPS / localhost atau Download Gambar)');
  }
  const item = new window.ClipboardItem({
    'image/png': generateAllPaketFlyerBlob(pakets, settings),
  });
  await navigator.clipboard.write([item]);
}
