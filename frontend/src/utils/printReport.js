import { NAMA_BULAN, formatRupiah, formatTanggal } from './format';
import { buildHonorSheetRows, resolveMapelLabel, splitHonorSheetColumns } from './honorSheet';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getKopSuratHtml(settings = {}) {
  const logoUrl = `${window.location.origin}/logo.png`;
  const nama = 'BRILLIANT HOUSE COURSE';
  const alamat = escapeHtml(
    settings.alamat_lembaga || 'Dusun Krajan, Blok C, RT.003/RW.024, Wonorejo, Kec. Kencong, Kab. Jember, Jawa Timur 68167'
  );
  const wa = escapeHtml(settings.wa_owner || settings.no_hp_lembaga || '0878-6836-5496');

  return `
    <div class="kop">
      <img src="${logoUrl}" alt="Logo Kiri" class="kop-logo" />
      <div class="kop-text">
        <div class="kop-title">${nama}</div>
        <div class="kop-sub">${alamat}</div>
        <div class="kop-sub">WhatsApp: ${wa}</div>
      </div>
      <img src="${logoUrl}" alt="Logo Kanan" class="kop-logo" />
    </div>
  `;
}

function openPrintIframe(documentTitle, bodyHtml) {
  const existing = document.getElementById('ahe-print-iframe');
  if (existing) existing.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'ahe-print-iframe';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const html = `<!doctype html>
  <html lang="id">
    <head>
      <meta charset="UTF-8" />
      <title>${escapeHtml(documentTitle)}</title>
      <style>
        @page { size: A4 portrait; margin: 14mm; }
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        body {
          font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
          color: #0f172a;
          margin: 0;
          padding: 0;
          font-size: 12px;
          line-height: 1.5;
          background: #ffffff;
        }
        .page { page-break-after: always; }
        .page:last-child { page-break-after: auto; }
        .kop {
          display: flex;
          align-items: center;
          gap: 16px;
          padding-bottom: 12px;
          border-bottom: 3px double #1e293b;
          margin-bottom: 18px;
        }
        .kop-logo {
          width: 64px;
          height: 64px;
          object-fit: contain;
          background: #ffffff;
          border-radius: 10px;
          border: 1px solid #e2e8f0;
        }
        .kop-text { flex: 1; text-align: center; }
        .kop-title { font-size: 18px; font-weight: 800; color: #ea580c; letter-spacing: 0.4px; }
        .kop-sub { font-size: 11px; color: #475569; margin-top: 2px; }
        .doc-header { text-align: center; margin-bottom: 18px; }
        .doc-title { font-size: 15px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #0f172a; }
        .doc-meta { font-size: 11px; color: #64748b; margin-top: 3px; }
        .summary-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
          margin-bottom: 18px;
        }
        .summary-box {
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 10px 12px;
          background: #f8fafc;
        }
        .summary-label { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b; }
        .summary-val { font-size: 14px; font-weight: 800; margin-top: 4px; color: #0f172a; font-variant-numeric: tabular-nums; }
        .text-green { color: #047857; }
        .text-red { color: #be123c; }
        .text-brand { color: #ea580c; }
        h3.section-title {
          font-size: 12px;
          font-weight: 800;
          text-transform: uppercase;
          color: #1e293b;
          margin: 16px 0 8px;
          padding-bottom: 4px;
          border-bottom: 1px solid #e2e8f0;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 14px;
        }
        th, td {
          border: 1px solid #cbd5e1;
          padding: 7px 10px;
          font-size: 11.5px;
          text-align: left;
        }
        th {
          background: #f1f5f9;
          font-weight: 700;
          color: #334155;
        }
        td.num, th.num {
          text-align: right;
          font-variant-numeric: tabular-nums;
        }
        tr.total-row td {
          background: #fdf2f8;
          font-weight: 800;
          color: #0f172a;
        }
        .highlight-box {
          border: 1.5px solid #ea580c;
          background: #fdf2f8;
          border-radius: 8px;
          padding: 12px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin: 14px 0;
        }
        .info-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 8px 18px;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 12px 14px;
          margin-bottom: 14px;
          background: #f8fafc;
        }
        .info-row { display: flex; justify-content: space-between; font-size: 11.5px; }
        .info-label { color: #64748b; }
        .info-val { font-weight: 700; color: #0f172a; }
        .note-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
          margin-top: 12px;
        }
        .note-card {
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 10px 12px;
          background: #ffffff;
        }
        .note-card-title { font-size: 10px; font-weight: 800; text-transform: uppercase; color: #475569; margin-bottom: 4px; }
        .signatures {
          display: flex;
          justify-content: space-between;
          margin-top: 28px;
          padding: 0 24px;
        }
        .sig-box { text-align: center; width: 200px; font-size: 11.5px; }
        .sig-space { height: 54px; }
        .sig-name { font-weight: 700; border-top: 1px solid #334155; padding-top: 4px; }
        .bar-wrap { width: 100%; height: 8px; background: #e2e8f0; border-radius: 99px; overflow: hidden; }
        .bar-fill { height: 100%; background: #ea580c; }
      </style>
    </head>
    <body>${bodyHtml}</body>
  </html>`;

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  };

  const img = doc.querySelector('img');
  if (img && !img.complete) {
    img.onload = triggerPrint;
    img.onerror = triggerPrint;
  } else {
    setTimeout(triggerPrint, 150);
  }
}

export function printLabaRugiReport(data, settings = {}, ownerName = 'Irma Indriani') {
  if (!data) return;
  const bulanNama = NAMA_BULAN[(data.periode?.bulan || 1) - 1];
  const tahun = data.periode?.tahun || '';
  const rincianOps = (data.beban?.rincian_operasional || [])
    .map(
      (r) => `
      <tr>
        <td style="padding-left:24px;">• Pengeluaran Unit (${escapeHtml(r.kategori)})</td>
        <td class="num">${formatRupiah(r.total)}</td>
      </tr>`
    )
    .join('');

  const trendRows = (data.trend || [])
    .map(
      (t) => `
      <tr>
        <td>${NAMA_BULAN[t.bulan - 1]} ${t.tahun}</td>
        <td class="num text-green">${formatRupiah(t.pendapatan)}</td>
        <td class="num text-red">${formatRupiah(t.pengeluaran)}</td>
        <td class="num" style="font-weight:700;">${formatRupiah(t.laba_bersih)}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="page">
      ${getKopSuratHtml(settings)}
      <div class="doc-header">
        <div class="doc-title">Laporan Laba Rugi (Profit &amp; Loss)</div>
        <div class="doc-meta">Periode: ${bulanNama} ${tahun} &bull; Dicetak: ${formatTanggal(new Date())}</div>
      </div>

      <div class="summary-grid">
        <div class="summary-box">
          <div class="summary-label">Total Pendapatan</div>
          <div class="summary-val text-green">${formatRupiah(data.pendapatan.total)}</div>
        </div>
        <div class="summary-box">
          <div class="summary-label">Total Beban &amp; Gaji</div>
          <div class="summary-val text-red">${formatRupiah(data.beban.total)}</div>
        </div>
        <div class="summary-box">
          <div class="summary-label">Laba Bersih</div>
          <div class="summary-val text-brand">${formatRupiah(data.laba_bersih)}</div>
        </div>
        <div class="summary-box">
          <div class="summary-label">Margin Laba</div>
          <div class="summary-val">${data.margin_persen}%</div>
        </div>
      </div>

      <h3 class="section-title">A. Rincian Pendapatan &amp; Beban Operasional</h3>
      <table>
        <thead>
          <tr>
            <th>Uraian Akun</th>
            <th class="num" style="width:200px;">Jumlah (IDR)</th>
          </tr>
        </thead>
        <tbody>
          <tr><td colspan="2" style="font-weight:700;background:#f8fafc;">PENDAPATAN</td></tr>
          <tr><td>Pendapatan SPP Bulanan</td><td class="num">${formatRupiah(data.pendapatan.spp)}</td></tr>
          <tr><td>Biaya Pendaftaran &amp; Lainnya</td><td class="num">${formatRupiah(data.pendapatan.pendaftaran_lainnya)}</td></tr>
          <tr><td>Penjualan Modul / Bahan Ajar</td><td class="num">${formatRupiah(data.pendapatan.penjualan_modul)}</td></tr>
          <tr class="total-row"><td>Total Pendapatan</td><td class="num text-green">${formatRupiah(data.pendapatan.total)}</td></tr>

          <tr><td colspan="2" style="font-weight:700;background:#f8fafc;">BEBAN &amp; PENGELUARAN</td></tr>
          <tr><td>Gaji Guru (Register Gaji Dibayar)</td><td class="num">${formatRupiah(data.beban.gaji_guru)}</td></tr>
          <tr><td>Pembelian Stok Modul</td><td class="num">${formatRupiah(data.beban.pembelian_modul)}</td></tr>
          <tr><td>Pengeluaran Unit Operasional</td><td class="num">${formatRupiah(data.beban.operasional_unit)}</td></tr>
          ${rincianOps}
          <tr class="total-row"><td>Total Beban</td><td class="num text-red">${formatRupiah(data.beban.total)}</td></tr>
        </tbody>
      </table>

      <div class="highlight-box">
        <span style="font-size:13px;font-weight:800;">LABA / RUGI BERSIH (${bulanNama.toUpperCase()} ${tahun})</span>
        <span style="font-size:16px;font-weight:800;color:#ea580c;">${formatRupiah(data.laba_bersih)} (${data.margin_persen}%)</span>
      </div>

      <h3 class="section-title">B. Rekapitulasi Tren 6 Bulan Terakhir</h3>
      <table>
        <thead>
          <tr>
            <th>Bulan</th>
            <th class="num">Pendapatan</th>
            <th class="num">Beban &amp; Gaji</th>
            <th class="num">Laba Bersih</th>
          </tr>
        </thead>
        <tbody>${trendRows}</tbody>
      </table>

      <div class="signatures">
        <div class="sig-box">
          <div>Disiapkan Oleh,</div>
          <div class="sig-space"></div>
          <div class="sig-name">Admin Keuangan</div>
        </div>
        <div class="sig-box">
          <div>Mengetahui, Owner</div>
          <div class="sig-space"></div>
          <div class="sig-name">${escapeHtml(ownerName)}</div>
        </div>
      </div>
    </div>
  `;

  openPrintIframe(`Laporan_Laba_Rugi_${bulanNama}_${tahun}`, html);
}

const ASPEK_LIST = [
  { key: 'nilai_membaca', label: 'Kelancaran Membaca / Berhitung' },
  { key: 'nilai_pemahaman', label: 'Pemahaman Materi' },
  { key: 'nilai_konsentrasi', label: 'Konsentrasi Belajar' },
  { key: 'nilai_kemandirian', label: 'Kemandirian' },
  { key: 'nilai_sikap', label: 'Sikap & Antusiasme' },
];

function getPredikat(score) {
  const n = Number(score || 0);
  if (n >= 5) return 'Sangat Baik';
  if (n >= 4) return 'Baik';
  if (n >= 3) return 'Cukup';
  return 'Perlu Pendampingan';
}

export function printMonthlyReport(items, settings = {}) {
  const list = Array.isArray(items) ? items : [items];
  if (list.length === 0) return;

  const pagesHtml = list
    .map((r) => {
      const bulanNama = NAMA_BULAN[(r.bulan || 1) - 1];
      const detailItems =
        Array.isArray(r.detail_nilai) && r.detail_nilai.length > 0
          ? r.detail_nilai
          : ASPEK_LIST.map((a) => ({ kriteria: a.label, nilai: Number(r[a.key] || 0) }));

      const aspekRows = detailItems
        .map((item) => {
          const val = Number(item.nilai || 0);
          return `
          <tr>
            <td>${escapeHtml(item.kriteria)}</td>
            <td style="width:160px;">
              <div class="bar-wrap"><div class="bar-fill" style="width:${(val / 5) * 100}%"></div></div>
            </td>
            <td class="num" style="width:70px;font-weight:700;">${val} / 5</td>
            <td style="width:130px;font-weight:600;">${getPredikat(val)}</td>
          </tr>
        `;
        })
        .join('');

      return `
        <div class="page">
          ${getKopSuratHtml(settings)}
          <div class="doc-header">
            <div class="doc-title">Laporan Perkembangan Belajar Siswa</div>
            <div class="doc-meta">Periode: ${bulanNama} ${r.tahun} &bull; Dicetak: ${formatTanggal(new Date())}</div>
          </div>

          <div class="info-grid">
            <div class="info-row"><span class="info-label">Nama Siswa</span><span class="info-val">${escapeHtml(r.nama_siswa)}</span></div>
            <div class="info-row"><span class="info-label">Program</span><span class="info-val">${escapeHtml(r.nama_program || '-')}</span></div>
            <div class="info-row"><span class="info-label">Kelas</span><span class="info-val">${escapeHtml(r.nama_kelas || '-')}</span></div>
            <div class="info-row"><span class="info-label">Guru Pembimbing</span><span class="info-val">${escapeHtml(r.nama_guru || '-')}</span></div>
          </div>

          <div class="highlight-box" style="margin-top:0;">
            <div>
              <div style="font-size:10px;font-weight:800;color:#ea580c;text-transform:uppercase;">Capaian Level / Materi Bulan Ini</div>
              <div style="font-size:13px;font-weight:800;margin-top:2px;">${escapeHtml(r.capaian_level)}</div>
            </div>
          </div>

          <h3 class="section-title">Penilaian Aspek Perkembangan</h3>
          <table>
            <thead>
              <tr>
                <th>Aspek Penilaian</th>
                <th>Grafik</th>
                <th class="num">Skor</th>
                <th>Predikat</th>
              </tr>
            </thead>
            <tbody>${aspekRows}</tbody>
          </table>

          <div class="note-grid">
            <div class="note-card">
              <div class="note-card-title">Catatan Perkembangan dari Guru</div>
              <div>${escapeHtml(r.catatan_perkembangan)}</div>
            </div>
            <div class="note-card">
              <div class="note-card-title">Saran Latihan di Rumah</div>
              <div>${escapeHtml(r.rekomendasi_ortu || 'Terus berikan apresiasi atas semangat belajar Ananda.')}</div>
            </div>
          </div>

          <div class="signatures">
            <div class="sig-box">
              <div>Orang Tua / Wali</div>
              <div class="sig-space"></div>
              <div class="sig-name">( ................................ )</div>
            </div>
            <div class="sig-box">
              <div>Guru Pembimbing</div>
              <div class="sig-space"></div>
              <div class="sig-name">${escapeHtml(r.nama_guru || 'Guru BHC COURSE')}</div>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  openPrintIframe('Monthly_Report_Siswa', pagesHtml);
}

function renderPrintSideCells(entry) {
  if (!entry) {
    return `
      <td style="border:1px solid #1e293b;padding:4px 6px;">&nbsp;</td>
      <td style="border:1px solid #1e293b;padding:4px 6px;">&nbsp;</td>
      <td style="border:1px solid #1e293b;padding:4px 6px;">&nbsp;</td>
      <td style="border:1px solid #1e293b;padding:4px 6px;">&nbsp;</td>
      <td style="border:1px solid #1e293b;padding:4px 6px;">&nbsp;</td>
    `;
  }
  const hi = entry.isTidakHadir ? 'background:#ef4444;color:#ffffff;font-weight:700;' : '';
  return `
    <td style="border:1px solid #1e293b;padding:4px 6px;text-align:center;">${entry.no}</td>
    <td style="border:1px solid #1e293b;padding:4px 6px;white-space:nowrap;">${escapeHtml(entry.hariDisplay)}</td>
    <td style="border:1px solid #1e293b;padding:4px 6px;text-align:right;white-space:nowrap;">${escapeHtml(entry.tanggalDisplay)}</td>
    <td style="border:1px solid #1e293b;padding:4px 6px;text-align:right;white-space:nowrap;${hi}">${escapeHtml(entry.nominalFormatted)}</td>
    <td style="border:1px solid #1e293b;padding:4px 6px;text-align:center;font-weight:700;${hi}">${escapeHtml(entry.keterangan)}</td>
  `;
}

export function printSlipGaji(slip, settings = {}) {
  if (!slip) return;
  const bulanNama = NAMA_BULAN[(slip.bulan || 1) - 1] || '';
  const unitLabel = slip.skema_gaji === 'harian' ? 'Hari Hadir' : 'Pertemuan';
  const mapelLabel = resolveMapelLabel(slip);
  const sheetRows = buildHonorSheetRows(slip.rincian_sesi);
  const { isTwoCol, pairedRows } = splitHonorSheetColumns(sheetRows);
  const totalSesiNominal = sheetRows.reduce((acc, r) => acc + r.nominal, 0);
  const hasAdjustments = Number(slip.total_bonus || 0) > 0 || Number(slip.total_kasbon || 0) > 0;

  const thStyle =
    'border:1px solid #0f172a;background:#ffff00;color:#0f172a;padding:5px 6px;text-align:center;font-size:11px;font-weight:800;white-space:nowrap;';

  const rincianSesiHtml =
    sheetRows.length > 0
      ? `
      <div style="margin-bottom:14px;">
        <div style="text-align:center;font-size:16px;font-weight:800;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:4px;">
          BULAN ${escapeHtml(bulanNama.toUpperCase())} ${escapeHtml(slip.tahun)}
        </div>
        <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:6px;">
          <span>Tentor : ${escapeHtml(slip.nama_guru)}</span>
          <span>Mapel : ${escapeHtml(mapelLabel)}</span>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:11px;">
          <thead>
            <tr>
              <th style="${thStyle}">No</th>
              <th style="${thStyle}">Hari</th>
              <th style="${thStyle}">Tanggal</th>
              <th style="${thStyle}">JUMLAH</th>
              <th style="${thStyle}">Keterangan</th>
              ${
                isTwoCol
                  ? `
              <th style="${thStyle}">No</th>
              <th style="${thStyle}">Hari</th>
              <th style="${thStyle}">Tanggal</th>
              <th style="${thStyle}">JUMLAH</th>
              <th style="${thStyle}">Keterangan</th>
              `
                  : ''
              }
            </tr>
          </thead>
          <tbody>
            ${pairedRows
              .map(
                (pair) => `
              <tr>
                ${renderPrintSideCells(pair.left)}
                ${isTwoCol ? renderPrintSideCells(pair.right) : ''}
              </tr>`
              )
              .join('')}
            <tr style="background:#fce4d6;font-weight:800;">
              <td colspan="${isTwoCol ? 9 : 4}" style="border:1px solid #0f172a;padding:6px;text-align:center;font-size:12px;">
                JUMLAH
              </td>
              <td style="border:1px solid #0f172a;padding:6px;text-align:right;white-space:nowrap;font-size:12px;">
                ${escapeHtml(formatRupiah(totalSesiNominal))}
              </td>
            </tr>
          </tbody>
        </table>
      </div>`
      : '';

  const ringkasanHtml =
    hasAdjustments || sheetRows.length === 0
      ? `
      <table>
        <thead>
          <tr>
            <th>Komponen Penghasilan / Potongan</th>
            <th class="num" style="width:180px;">Nominal (IDR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Honor Mengajar Pokok (${slip.jumlah_unit} ${unitLabel})</td>
            <td class="num">${formatRupiah(slip.gaji_pokok)}</td>
          </tr>
          <tr>
            <td>Tambahan Bonus</td>
            <td class="num text-green">+ ${formatRupiah(slip.total_bonus)}</td>
          </tr>
          <tr>
            <td>Potongan Kasbon / Lainnya</td>
            <td class="num text-red">- ${formatRupiah(slip.total_kasbon)}</td>
          </tr>
          <tr class="total-row">
            <td>Total Honor Bersih Diterima</td>
            <td class="num text-brand" style="font-size:14px;">${formatRupiah(slip.gaji_bersih)}</td>
          </tr>
        </tbody>
      </table>`
      : '';

  const slipMetaLine = slip.no_slip
    ? `No. Slip: ${escapeHtml(slip.no_slip)} &bull; Dibayar: ${formatTanggal(slip.tanggal_bayar)}`
    : `Periode: ${bulanNama} ${slip.tahun} &bull; Rekap Rincian Kelas Berjalan`;

  const html = `
    <div class="page">
      ${getKopSuratHtml(settings)}
      <div class="doc-meta" style="text-align:center;margin-bottom:10px;">${slipMetaLine}</div>

      ${rincianSesiHtml}

      ${ringkasanHtml}

      ${slip.catatan ? `<p style="font-size:11px;color:#475569;">Catatan: ${escapeHtml(slip.catatan)}</p>` : ''}

      <div class="signatures">
        <div class="sig-box">
          <div>Penerima,</div>
          <div class="sig-space"></div>
          <div class="sig-name">${escapeHtml(slip.nama_guru)}</div>
        </div>
        <div class="sig-box">
          <div>Admin Keuangan,</div>
          <div class="sig-space"></div>
          <div class="sig-name">${escapeHtml(settings.admin_keuangan_nama || slip.admin_keuangan_nama || 'Admin Keuangan')}</div>
        </div>
      </div>
    </div>
  `;

  openPrintIframe(`Slip_Honor_${slip.no_slip || slip.nama_guru || 'Tentor'}`, html);
}

export function printKuitansiHtml(pembayaran, settings = {}, namaPenerima = 'Admin BHC COURSE') {
  if (!pembayaran) return;
  const namaBulan = pembayaran.bulan ? NAMA_BULAN[Number(pembayaran.bulan) - 1] : '';
  const jenisLabel = String(pembayaran.jenis_pembayaran || 'SPP').toUpperCase();
  const programLabel = pembayaran.nama_program ? ` - ${pembayaran.nama_program}` : '';
  const periodeLabel = namaBulan ? ` (${namaBulan} ${pembayaran.tahun || ''})` : '';
  const rincianText = `${jenisLabel}${programLabel}${periodeLabel}: ${formatRupiah(pembayaran.nominal)}`;
  const catatanText = pembayaran.keterangan
    ? `${pembayaran.keterangan} (${String(pembayaran.metode || 'transfer').toUpperCase()})`
    : `Pembayaran ${String(pembayaran.metode || 'transfer').toUpperCase()}`;

  const d = new Date(pembayaran.tanggal_bayar);
  const tglSlash = Number.isNaN(d.getTime())
    ? pembayaran.tanggal_bayar
    : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

  const html = `
    <div class="page" style="border:2px solid #334155;padding:24px 28px;font-family:'Courier New',Courier,monospace;">
      ${getKopSuratHtml(settings)}
      <div style="display:flex;justify-content:space-between;border-bottom:1px solid #64748b;padding-bottom:8px;margin-bottom:14px;">
        <span>No: ${escapeHtml(pembayaran.no_kuitansi)}</span>
        <span>${escapeHtml(tglSlash)}</span>
      </div>
      <div style="margin-bottom:14px;">
        <div style="display:flex;gap:8px;margin-bottom:6px;">
          <span style="width:165px;">Telah terima dari :</span>
          <strong style="flex:1;border-bottom:1px dashed #cbd5e1;text-transform:uppercase;">${escapeHtml(pembayaran.nama_siswa)}</strong>
        </div>
        <div style="display:flex;gap:8px;">
          <span style="width:165px;">Orang Tua / Wali  :</span>
          <span style="flex:1;border-bottom:1px dashed #cbd5e1;">${escapeHtml(pembayaran.nama_ortu || '-')}</span>
        </div>
      </div>
      <div style="margin:14px 0;">
        <div style="font-weight:700;margin-bottom:4px;">Rincian Pembayaran:</div>
        <div>${escapeHtml(rincianText)}</div>
        <div style="margin-top:8px;color:#334155;">Catatan: ${escapeHtml(catatanText)}</div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:24px;">
        <div style="border:1.5px solid #334155;background:#f1f5f9;padding:12px 20px;font-size:18px;font-weight:700;">
          TOTAL: ${formatRupiah(pembayaran.nominal)}
        </div>
        <div style="text-align:center;width:200px;">
          <div>Penerima,</div>
          <div style="height:44px;"></div>
          <strong>( ${escapeHtml(namaPenerima)} )</strong>
        </div>
      </div>
      <p style="text-align:center;font-style:italic;color:#64748b;margin-top:24px;font-size:11px;">
        "Belajar Asyik, Hebat, dan Menyenangkan"
      </p>
    </div>
  `;
  openPrintIframe(`Kuitansi_${pembayaran.no_kuitansi}`, html);
}

export function printCashflowHarianReport({ summary, rekap_harian = [] }, settings = {}, userName = 'Admin') {
  if (!summary) return;
  const bulanNama = NAMA_BULAN[(summary.periode?.bulan || 1) - 1];
  const tahun = summary.periode?.tahun || '';

  const rowsHtml = rekap_harian
    .map(
      (d) => `
      <tr>
        <td>${formatTanggal(d.tanggal)}</td>
        <td class="num">${d.jumlah_transaksi}</td>
        <td class="num text-green">${formatRupiah(d.kas_masuk)}</td>
        <td class="num text-red">${formatRupiah(d.kas_keluar)}</td>
        <td class="num" style="font-weight:700;">${formatRupiah(d.arus_bersih)}</td>
        <td class="num text-brand" style="font-weight:700;">${formatRupiah(d.saldo_akumulasi)}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="page">
      ${getKopSuratHtml(settings)}
      <div class="doc-header">
        <div class="doc-title">Laporan Cashflow Harian &amp; Rekap Akhir Bulan</div>
        <div class="doc-meta">Periode: ${bulanNama} ${tahun} &bull; Dicetak: ${formatTanggal(new Date())}</div>
      </div>

      <div class="summary-grid" style="grid-template-columns: repeat(3, 1fr);">
        <div class="summary-box">
          <div class="summary-label">Total Kas Masuk</div>
          <div class="summary-val text-green">${formatRupiah(summary.total_masuk)}</div>
        </div>
        <div class="summary-box">
          <div class="summary-label">Total Kas Keluar</div>
          <div class="summary-val text-red">${formatRupiah(summary.total_keluar)}</div>
        </div>
        <div class="summary-box">
          <div class="summary-label">Saldo Bersih Akhir Bulan</div>
          <div class="summary-val text-brand">${formatRupiah(summary.saldo_akhir)}</div>
        </div>
      </div>

      <h3 class="section-title">Rekapitulasi Arus Kas per Tanggal</h3>
      <table>
        <thead>
          <tr>
            <th>Tanggal</th>
            <th class="num">Transaksi</th>
            <th class="num">Kas Masuk</th>
            <th class="num">Kas Keluar</th>
            <th class="num">Arus Bersih</th>
            <th class="num">Saldo Akumulasi</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="6" style="text-align:center;">Belum ada transaksi pada periode ini</td></tr>'}
          <tr class="total-row">
            <td>TOTAL AKHIR BULAN</td>
            <td class="num">${summary.total_transaksi || 0}</td>
            <td class="num text-green">${formatRupiah(summary.total_masuk)}</td>
            <td class="num text-red">${formatRupiah(summary.total_keluar)}</td>
            <td class="num">${formatRupiah(summary.saldo_akhir)}</td>
            <td class="num text-brand">${formatRupiah(summary.saldo_akhir)}</td>
          </tr>
        </tbody>
      </table>

      <div class="signatures">
        <div class="sig-box">
          <div>Dibuat Oleh,</div>
          <div class="sig-space"></div>
          <div class="sig-name">${escapeHtml(userName)}</div>
        </div>
        <div class="sig-box">
          <div>Mengetahui, Owner</div>
          <div class="sig-space"></div>
          <div class="sig-name">${escapeHtml(settings.admin_keuangan_nama || slip.admin_keuangan_nama || 'Admin Keuangan')}</div>
        </div>
      </div>
    </div>
  `;

  openPrintIframe(`Cashflow_Harian_${bulanNama}_${tahun}`, html);
}

export function printNotulensiRapat(rapat, settings = {}) {
  if (!rapat) return;
  const bulanNama = NAMA_BULAN[Number(rapat.bulan || 1) - 1] || '';

  const html = `
    <div class="page">
      ${getKopSuratHtml(settings)}

      <div class="doc-header">
        <div class="doc-title">NOTULENSI RAPAT BULANAN</div>
        <div class="doc-sub">${escapeHtml(rapat.judul_rapat)} • ${bulanNama} ${rapat.tahun}</div>
      </div>

      <table style="margin-bottom:14px;">
        <tbody>
          <tr><td style="width:160px;font-weight:700;background:#f8fafc;">Tanggal Rapat</td><td>${escapeHtml(formatTanggal(rapat.tanggal_rapat))}</td></tr>
          <tr><td style="font-weight:700;background:#f8fafc;">Pimpinan Rapat</td><td>${escapeHtml(rapat.pimpinan_rapat)}</td></tr>
          <tr><td style="font-weight:700;background:#f8fafc;">Peserta Rapat</td><td>${escapeHtml(rapat.peserta || '-')}</td></tr>
          <tr><td style="font-weight:700;background:#f8fafc;">Status Dokumen</td><td>${escapeHtml(String(rapat.status || 'final').toUpperCase())}</td></tr>
        </tbody>
      </table>

      <h3 class="section-title">1. Agenda Rapat</h3>
      <div style="border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin-bottom:12px;white-space:pre-line;">${escapeHtml(rapat.agenda)}</div>

      <h3 class="section-title">2. Hasil Keputusan &amp; Pembahasan</h3>
      <div style="border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin-bottom:12px;white-space:pre-line;">${escapeHtml(rapat.hasil_keputusan)}</div>

      ${
        rapat.tindak_lanjut
          ? `<h3 class="section-title">3. Rencana Tindak Lanjut (Action Plan)</h3>
             <div style="border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin-bottom:12px;white-space:pre-line;">${escapeHtml(rapat.tindak_lanjut)}</div>`
          : ''
      }

      <div class="signatures">
        <div class="sig-box">
          <div>Notulis / Admin,</div>
          <div class="sig-space"></div>
          <div class="sig-name">Admin BHC COURSE</div>
        </div>
        <div class="sig-box">
          <div>Pimpinan Rapat,</div>
          <div class="sig-space"></div>
          <div class="sig-name">${escapeHtml(rapat.pimpinan_rapat)}</div>
        </div>
      </div>
    </div>
  `;

  openPrintIframe(`Notulensi_Rapat_${bulanNama}_${rapat.tahun}`, html);
}

export function printSopDokumen(sop, settings = {}) {
  if (!sop) return;
  const kategoriMap = {
    guru: 'SOP UNTUK GURU',
    ortu: 'SOP UNTUK ORANG TUA',
    umum: 'SOP UMUM / OPERASIONAL',
  };
  const kategoriLabel = kategoriMap[sop.kategori] || 'STANDAR OPERASIONAL PROSEDUR';

  const html = `
    <div class="page">
      ${getKopSuratHtml(settings)}

      <div class="doc-header">
        <div class="doc-title">${escapeHtml(sop.judul)}</div>
        <div class="doc-sub">${kategoriLabel} • Urutan #${escapeHtml(sop.urutan || 1)} • Diperbarui ${escapeHtml(formatTanggal(sop.updated_at || sop.created_at))}</div>
      </div>

      ${
        sop.ringkasan
          ? `<div style="border:1px solid #fde68a;background:#fffbeb;border-radius:8px;padding:12px;margin-bottom:14px;font-weight:600;color:#9a3412;">
               ${escapeHtml(sop.ringkasan)}
             </div>`
          : ''
      }

      <h3 class="section-title">Ketentuan &amp; Prosedur Pelaksanaan</h3>
      <div style="border:1px solid #e2e8f0;border-radius:8px;padding:14px;white-space:pre-line;line-height:1.7;">${escapeHtml(sop.isi_sop)}</div>

      <div class="signatures">
        <div class="sig-box">
          <div>Diterbitkan Oleh,</div>
          <div class="sig-space"></div>
          <div class="sig-name">Admin Lembaga</div>
        </div>
        <div class="sig-box">
          <div>Mengetahui, Owner</div>
          <div class="sig-space"></div>
          <div class="sig-name">${escapeHtml(settings.nama_owner || 'BHC COURSE')}</div>
        </div>
      </div>
    </div>
  `;

  openPrintIframe(`SOP_${String(sop.judul || 'Dokumen').replace(/\s+/g, '_')}`, html);
}
