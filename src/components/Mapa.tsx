'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

export function Mapa({ lat, lon }: { lat: number; lon: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let fim = () => {}, vivo = true;
    void import('leaflet').then(({ default: L }) => {
      if (!vivo || !ref.current) return;
      const m = L.map(ref.current, { scrollWheelZoom: false }).setView([lat, lon], 16);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
      L.circleMarker([lat, lon], { radius: 11, color: '#fff', weight: 3, fillColor: '#b3261e', fillOpacity: 1 }).addTo(m);
      fim = () => m.remove();
    });
    return () => { vivo = false; fim(); };
  }, [lat, lon]);
  return <div ref={ref} className="mapa" role="region" aria-label="Mapa do local do exame" />;
}
