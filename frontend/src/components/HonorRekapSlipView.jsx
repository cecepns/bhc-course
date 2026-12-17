import { NAMA_BULAN, formatRupiah, formatTanggal } from '@/utils/format';
import {
  buildHonorSheetRows,
  resolveMapelLabel,
  splitHonorSheetColumns,
} from '@/utils/honorSheet';

const TH_CLASS =
  'border border-slate-800 bg-[#FFFF00] px-2 py-1.5 text-center text-[11px] font-extrabold text-slate-950 whitespace-nowrap';
const TD_BASE = 'border border-slate-700 px-2 py-1 text-xs text-slate-900';

function renderSideCells(entry) {
  if (!entry) {
    return (
      <>
        <td className={`${TD_BASE} text-center bg-slate-50/40`}>&nbsp;</td>
        <td className={`${TD_BASE} bg-slate-50/40`}>&nbsp;</td>
        <td className={`${TD_BASE} bg-slate-50/40`}>&nbsp;</td>
        <td className={`${TD_BASE} bg-slate-50/40`}>&nbsp;</td>
        <td className={`${TD_BASE} bg-slate-50/40`}>&nbsp;</td>
      </>
    );
  }

  const highlightClass = entry.isTidakHadir ? 'bg-[#EF4444] text-white font-bold' : '';

  return (
    <>
      <td className={`${TD_BASE} text-center tabular-nums w-9`}>{entry.no}</td>
      <td className={`${TD_BASE} whitespace-nowrap w-16`}>{entry.hariDisplay}</td>
      <td className={`${TD_BASE} text-right whitespace-nowrap tabular-nums w-16`}>
        {entry.tanggalDisplay}
      </td>
      <td className={`${TD_BASE} text-right whitespace-nowrap tabular-nums w-24 ${highlightClass}`}>
        {entry.nominalFormatted}
      </td>
      <td className={`${TD_BASE} text-center font-bold ${highlightClass}`}>
        {entry.keterangan}
      </td>
    </>
  );
}

/**
 * Renders the Tentor session honor breakdown matching the client's spreadsheet format.
 */
export function HonorRekapSlipView({ slip, bulanOverride, tahunOverride }) {
  if (!slip) return null;

  const bulanIdx = Number(slip.bulan || bulanOverride || 1) - 1;
  const bulanNama = NAMA_BULAN[bulanIdx] || '';
  const tahun = slip.tahun || tahunOverride || new Date().getFullYear();
  const mapelLabel = resolveMapelLabel(slip);

  const sheetRows = buildHonorSheetRows(slip.rincian_sesi);
  const { isTwoCol, pairedRows } = splitHonorSheetColumns(sheetRows);
  const totalSesi = sheetRows.reduce((acc, r) => acc + r.nominal, 0);
  const bonus = Number(slip.total_bonus || 0);
  const kasbon = Number(slip.total_kasbon || 0);
  const gajiPokok = sheetRows.length > 0 && slip.skema_gaji !== 'harian' ? totalSesi : Number(slip.gaji_pokok || 0);
  const honorBersih = slip.gaji_bersih != null ? Number(slip.gaji_bersih) : Math.max(0, gajiPokok + bonus - kasbon);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-300 rounded-xl p-4 sm:p-5 overflow-x-auto">
        <div className="min-w-[640px]">
          <h3 className="text-center text-base sm:text-lg font-extrabold tracking-wide text-slate-950 uppercase">
            BULAN {bulanNama.toUpperCase()} {tahun}
          </h3>

          <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-slate-800 mt-1.5 mb-2 px-0.5">
            <span>Tentor : {slip.nama_guru}</span>
            <span>Mapel : {mapelLabel}</span>
          </div>

          {sheetRows.length === 0 ? (
            <div className="border border-slate-300 rounded-lg p-6 text-center text-xs text-slate-500 bg-slate-50">
              Belum ada sesi kelas berjalan di Monitor Harian untuk periode {bulanNama} {tahun}.
              {slip.skema_gaji === 'harian' && (
                <p className="mt-1 font-semibold text-slate-700">
                  Skema Harian: {slip.jumlah_unit || 0} hari hadir × {formatRupiah(slip.tarif_unit || 0)} ={' '}
                  {formatRupiah(gajiPokok)}
                </p>
              )}
            </div>
          ) : (
            <table className="w-full border-collapse border border-slate-800 text-xs">
              <thead>
                <tr>
                  <th className={TH_CLASS}>No</th>
                  <th className={TH_CLASS}>Hari</th>
                  <th className={TH_CLASS}>Tanggal</th>
                  <th className={TH_CLASS}>JUMLAH</th>
                  <th className={TH_CLASS}>Keterangan</th>
                  {isTwoCol && (
                    <>
                      <th className={TH_CLASS}>No</th>
                      <th className={TH_CLASS}>Hari</th>
                      <th className={TH_CLASS}>Tanggal</th>
                      <th className={TH_CLASS}>JUMLAH</th>
                      <th className={TH_CLASS}>Keterangan</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {pairedRows.map((pair, idx) => (
                  <tr key={pair.left.id || idx}>
                    {renderSideCells(pair.left)}
                    {isTwoCol && renderSideCells(pair.right)}
                  </tr>
                ))}
                <tr className="bg-[#FCE4D6] font-extrabold text-slate-950">
                  <td colSpan={isTwoCol ? 9 : 4} className="border border-slate-800 px-3 py-1.5 text-center tracking-wide">
                    JUMLAH
                  </td>
                  <td className="border border-slate-800 px-2.5 py-1.5 text-right whitespace-nowrap tabular-nums">
                    {formatRupiah(totalSesi)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <p className="text-slate-500">Info Slip &amp; Status</p>
          <p className="font-bold text-slate-900 mt-0.5">
            {slip.no_slip ? `${slip.no_slip} • Dibayar ${formatTanggal(slip.tanggal_bayar)}` : 'Belum Difinalisasi'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <p className="text-slate-500">Bonus (+) / Kasbon (-)</p>
          <p className="font-bold mt-0.5 tabular-nums">
            <span className="text-emerald-600">+{formatRupiah(bonus)}</span>
            <span className="text-slate-400 mx-1.5">/</span>
            <span className="text-rose-600">-{formatRupiah(kasbon)}</span>
          </p>
        </div>
        <div className="rounded-xl border border-orange-200 bg-amber-50 px-3.5 py-2.5">
          <p className="text-slate-600 font-semibold">Total Honor Bersih Diterima</p>
          <p className="text-base font-extrabold text-[#EA580C] mt-0.5 tabular-nums">
            {formatRupiah(honorBersih)}
          </p>
        </div>
      </div>
    </div>
  );
}
