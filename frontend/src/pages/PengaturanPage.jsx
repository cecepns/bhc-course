import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Save, MapPin, MessageCircle, Sliders, Building2, ExternalLink } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { FormField, inputClass } from '@/components/FormField';
import { LocationPickerMap } from '@/components/LocationPickerMap';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getErrorMessage, requestGet, requestPut } from '@/utils/request';

const BHC_MAPS_URL = 'https://maps.app.goo.gl/B4EfHU27XQb6sezc8';
const BHC_LAT = '-8.2846875';
const BHC_LNG = '113.3853125';
const BHC_ADDRESS =
  'Dusun Krajan, Blok C, RT.003/RW.024, Krajang, Wonorejo, Kec. Kencong, Kabupaten Jember, Jawa Timur 68167';

const PLACEHOLDERS_TAGIHAN = [
  '{nama_siswa}',
  '{bulan}',
  '{tahun}',
  '{tanggal_jatuh_tempo}',
  '{nominal}',
  '{bank_nama}',
  '{bank_atas_nama}',
  '{bank_no_rek}',
];

export function PengaturanPage() {
  const [tab, setTab] = useState('pembayaran'); // 'umum' | 'absensi' | 'pembayaran' | 'sidebar'
  const [form, setForm] = useState({});
  const [menuGuru, setMenuGuru] = useState({
    absensi: true,
    jadwal: true,
    monitor_harian: true,
    perkembangan: true,
    izin: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await requestGet(API_ENDPOINTS.PENGATURAN);
      const data = res.data || {};
      setForm(data);
      if (data.menu_sidebar_guru) {
        try {
          setMenuGuru(JSON.parse(data.menu_sidebar_guru));
        } catch {
          // Ignore parse error
        }
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Browser tidak mendukung GPS');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          lokasi_lat: String(pos.coords.latitude.toFixed(6)),
          lokasi_lng: String(pos.coords.longitude.toFixed(6)),
        }));
        toast.success('Koordinat GPS saat ini berhasil diambil');
      },
      () => toast.error('Gagal mengambil lokasi GPS. Pastikan izin lokasi aktif.')
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await requestPut(API_ENDPOINTS.PENGATURAN, {
        ...form,
        menu_sidebar_guru: JSON.stringify(menuGuru),
      });
      toast.success('Pengaturan sistem berhasil disimpan');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const insertPlaceholder = (token) => {
    setForm((f) => ({
      ...f,
      template_tagihan_wa: `${f.template_tagihan_wa || ''} ${token}`.trim(),
    }));
  };

  return (
    <Layout title="Pengaturan Sistem">
      <PageHeader title="Pengaturan Sistem" />

      <div className="flex flex-wrap gap-2 mb-5">
        {[
          { id: 'pembayaran', label: 'Pembayaran & Template WA', icon: MessageCircle },
          { id: 'absensi', label: 'Radius GPS & Jam Kerja', icon: MapPin },
          { id: 'umum', label: 'Profil Lembaga', icon: Building2 },
          { id: 'sidebar', label: 'Menu Sidebar Tentor', icon: Sliders },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                tab === t.id
                  ? 'bg-[#EA580C] text-white border-[#EA580C]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200/70 animate-pulse" />
      ) : (
        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-6">
          {tab === 'pembayaran' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField label="Nama Bank">
                  <input type="text" className={inputClass} value={form.bank_nama || ''} onChange={(e) => setForm((f) => ({ ...f, bank_nama: e.target.value }))} />
                </FormField>
                <FormField label="Atas Nama Rekening">
                  <input type="text" className={inputClass} value={form.bank_atas_nama || ''} onChange={(e) => setForm((f) => ({ ...f, bank_atas_nama: e.target.value }))} />
                </FormField>
                <FormField label="Nomor Rekening">
                  <input type="text" className={inputClass} value={form.bank_no_rek || ''} onChange={(e) => setForm((f) => ({ ...f, bank_no_rek: e.target.value }))} />
                </FormField>
              </div>

              <div>
                <FormField label="Template Pesan WhatsApp Tagihan Jatuh Tempo SPP">
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {PLACEHOLDERS_TAGIHAN.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => insertPlaceholder(p)}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-amber-50 text-xs font-mono text-slate-700 hover:text-[#EA580C]"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={9}
                    className={inputClass}
                    value={form.template_tagihan_wa || ''}
                    onChange={(e) => setForm((f) => ({ ...f, template_tagihan_wa: e.target.value }))}
                  />
                </FormField>
              </div>

              <FormField label="Template Pesan WhatsApp Kuitansi Lunas">
                <textarea
                  rows={5}
                  className={inputClass}
                  value={form.template_kuitansi_wa || ''}
                  onChange={(e) => setForm((f) => ({ ...f, template_kuitansi_wa: e.target.value }))}
                />
              </FormField>
            </div>
          )}

          {tab === 'absensi' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Titik Koordinat Lokasi Bimbel</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Titik pusat absensi GPS tentor.{' '}
                    <a
                      href={BHC_MAPS_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#EA580C] font-semibold hover:underline"
                    >
                      Buka Google Maps BHC
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, lokasi_lat: BHC_LAT, lokasi_lng: BHC_LNG }));
                      toast.success('Koordinat BHC COURSE (Wonorejo, Kencong) diterapkan');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-[#EA580C] hover:bg-amber-100 text-xs font-semibold"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Set Lokasi BHC (Kencong)
                  </button>
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 text-xs font-semibold"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Gunakan Lokasi Saat Ini
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField label="Latitude">
                  <input type="text" className={inputClass} value={form.lokasi_lat || ''} onChange={(e) => setForm((f) => ({ ...f, lokasi_lat: e.target.value }))} />
                </FormField>
                <FormField label="Longitude">
                  <input type="text" className={inputClass} value={form.lokasi_lng || ''} onChange={(e) => setForm((f) => ({ ...f, lokasi_lng: e.target.value }))} />
                </FormField>
                <FormField label="Radius Maksimal (Meter)">
                  <input type="number" min="10" className={inputClass} value={form.radius_meter || 150} onChange={(e) => setForm((f) => ({ ...f, radius_meter: e.target.value }))} />
                </FormField>
                <FormField label="Jam Masuk Baku">
                  <input type="time" className={inputClass} value={form.jam_masuk_baku || '08:00'} onChange={(e) => setForm((f) => ({ ...f, jam_masuk_baku: e.target.value }))} />
                </FormField>
                <FormField label="Jam Pulang Baku">
                  <input type="time" className={inputClass} value={form.jam_pulang_baku || '16:00'} onChange={(e) => setForm((f) => ({ ...f, jam_pulang_baku: e.target.value }))} />
                </FormField>
                <FormField label="Toleransi Terlambat (Menit)">
                  <input type="number" className={inputClass} value={form.toleransi_terlambat_menit || 10} onChange={(e) => setForm((f) => ({ ...f, toleransi_terlambat_menit: e.target.value }))} />
                </FormField>
              </div>

              <LocationPickerMap
                latitude={form.lokasi_lat || BHC_LAT}
                longitude={form.lokasi_lng || BHC_LNG}
                radiusMeter={form.radius_meter || 150}
                onChange={(lat, lng) =>
                  setForm((f) => ({ ...f, lokasi_lat: String(lat), lokasi_lng: String(lng) }))
                }
              />
            </div>
          )}

          {tab === 'umum' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Nama Lembaga">
                <input type="text" className={inputClass} value={form.nama_lembaga || ''} onChange={(e) => setForm((f) => ({ ...f, nama_lembaga: e.target.value }))} />
              </FormField>
              <FormField label="No. WhatsApp Lembaga">
                <input type="text" className={inputClass} value={form.no_hp_lembaga || ''} onChange={(e) => setForm((f) => ({ ...f, no_hp_lembaga: e.target.value }))} />
              </FormField>
              <FormField label="No. WhatsApp Owner (Login Footer)">
                <input type="text" placeholder="0812..." className={inputClass} value={form.wa_owner || ''} onChange={(e) => setForm((f) => ({ ...f, wa_owner: e.target.value }))} />
              </FormField>
              <FormField label="No. WhatsApp Admin (Login Footer)">
                <input type="text" placeholder="0812..." className={inputClass} value={form.wa_admin || ''} onChange={(e) => setForm((f) => ({ ...f, wa_admin: e.target.value }))} />
              </FormField>
              <FormField label="Link / Username TikTok">
                <input type="text" placeholder="https://tiktok.com/@bhccourse atau @bhccourse" className={inputClass} value={form.sosmed_tiktok || ''} onChange={(e) => setForm((f) => ({ ...f, sosmed_tiktok: e.target.value }))} />
              </FormField>
              <FormField label="Link / Username Instagram">
                <input type="text" placeholder="https://instagram.com/bhccourse atau @bhccourse" className={inputClass} value={form.sosmed_instagram || ''} onChange={(e) => setForm((f) => ({ ...f, sosmed_instagram: e.target.value }))} />
              </FormField>
              <div className="sm:col-span-2 space-y-2">
                <FormField label="Alamat Lengkap">
                  <input type="text" className={inputClass} value={form.alamat_lembaga || ''} onChange={(e) => setForm((f) => ({ ...f, alamat_lembaga: e.target.value }))} />
                </FormField>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <a
                    href={BHC_MAPS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#EA580C] font-semibold hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Lihat Lokasi BHC COURSE di Google Maps
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, nama_lembaga: f.nama_lembaga || 'BHC COURSE', alamat_lembaga: BHC_ADDRESS }));
                      toast.success('Alamat resmi BHC COURSE diterapkan');
                    }}
                    className="text-slate-600 hover:text-[#EA580C] font-semibold underline"
                  >
                    Gunakan Alamat Resmi BHC COURSE
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'sidebar' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { key: 'absensi', label: 'Absensi GPS Radius' },
                { key: 'jadwal', label: 'Jadwal & Kelas' },
                { key: 'monitor_harian', label: 'Monitor Harian' },
                { key: 'perkembangan', label: 'Monthly Report Siswa' },
                { key: 'izin', label: 'Pengajuan Izin' },
              ].map((m) => (
                <label key={m.key} className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                  <span className="text-sm font-semibold text-slate-700">{m.label}</span>
                  <input
                    type="checkbox"
                    checked={menuGuru[m.key] !== false}
                    onChange={(e) => setMenuGuru((prev) => ({ ...prev, [m.key]: e.target.checked }))}
                    className="w-4 h-4 accent-[#EA580C]"
                  />
                </label>
              ))}
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>
      )}
    </Layout>
  );
}
