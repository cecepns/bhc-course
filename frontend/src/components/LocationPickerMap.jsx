import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

export function LocationPickerMap({ latitude, longitude, radiusMeter = 150, onChange }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const latNum = Number.isFinite(Number(latitude)) && Number(latitude) !== 0 ? Number(latitude) : -8.2846875;
  const lngNum = Number.isFinite(Number(longitude)) && Number(longitude) !== 0 ? Number(longitude) : 113.3853125;
  const radNum = Math.max(10, Number(radiusMeter) || 150);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latNum, lngNum],
      zoom: 17,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([latNum, lngNum], { draggable: true }).addTo(map);
    marker.bindPopup('Lokasi Kantor BHC COURSE (geser pin untuk menyesuaikan)').openPopup();

    const circle = L.circle([latNum, lngNum], {
      radius: radNum,
      color: '#EA580C',
      weight: 2,
      fillColor: '#F59E0B',
      fillOpacity: 0.18,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      circle.setLatLng(pos);
      onChangeRef.current?.(pos.lat.toFixed(7), pos.lng.toFixed(7));
    });

    map.on('click', (e) => {
      const { lat, lng } = e.latlng;
      marker.setLatLng([lat, lng]);
      circle.setLatLng([lat, lng]);
      onChangeRef.current?.(lat.toFixed(7), lng.toFixed(7));
    });

    mapRef.current = map;
    markerRef.current = marker;
    circleRef.current = circle;

    // Ensure proper size calculation inside tabs
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !circleRef.current) return;
    const current = markerRef.current.getLatLng();
    const moved = Math.abs(current.lat - latNum) > 0.00001 || Math.abs(current.lng - lngNum) > 0.00001;
    if (moved) {
      markerRef.current.setLatLng([latNum, lngNum]);
      circleRef.current.setLatLng([latNum, lngNum]);
      mapRef.current.panTo([latNum, lngNum]);
    }
    circleRef.current.setRadius(radNum);
  }, [latNum, lngNum, radNum]);

  return (
    <div className="space-y-1.5">
      <div
        ref={containerRef}
        className="w-full h-72 sm:h-80 rounded-2xl border border-slate-200 overflow-hidden z-0"
      />
      <p className="text-[11px] text-slate-500">
        Tip: Geser pin biru (drag marker) atau klik titik di peta untuk menyesuaikan posisi tepat gedung BHC COURSE. Lingkaran oranye menunjukkan area radius absensi ({radNum} m).
      </p>
    </div>
  );
}
