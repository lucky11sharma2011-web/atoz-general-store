import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface InteractiveMapPickerProps {
  lat: number;
  lng: number;
  radiusKm?: number;
  heightClass?: string;
  onChange: (lat: number, lng: number) => void;
}

const PIN_ICON = L.divIcon({
  className: 'custom-leaflet-pin',
  html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;background:#DC2626;border:3px solid #F8CB46;transform:rotate(-45deg);box-shadow:0 4px 10px rgba(0,0,0,0.35);"></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 26],
});

export const InteractiveMapPicker: React.FC<InteractiveMapPickerProps> = ({
  lat,
  lng,
  radiusKm,
  heightClass = 'h-64',
  onChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([lat, lng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([lat, lng], {
      draggable: true,
      icon: PIN_ICON,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChangeRef.current(
        Number(pos.lat.toFixed(6)),
        Number(pos.lng.toFixed(6))
      );
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      onChangeRef.current(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    });

    mapRef.current = map;
    markerRef.current = marker;

    if (radiusKm && radiusKm > 0) {
      circleRef.current = L.circle([lat, lng], {
        radius: radiusKm * 1000,
        color: '#DC2626',
        fillColor: '#F8CB46',
        fillOpacity: 0.22,
        weight: 2,
      }).addTo(map);
    }

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, []);

  // Sync marker, circle, and pan when lat/lng or radiusKm changes externally
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    marker.setLatLng([lat, lng]);
    map.panTo([lat, lng], { animate: true });

    if (radiusKm && radiusKm > 0) {
      if (circleRef.current) {
        circleRef.current.setLatLng([lat, lng]);
        circleRef.current.setRadius(radiusKm * 1000);
      } else {
        circleRef.current = L.circle([lat, lng], {
          radius: radiusKm * 1000,
          color: '#DC2626',
          fillColor: '#F8CB46',
          fillOpacity: 0.22,
          weight: 2,
        }).addTo(map);
      }
    } else if (circleRef.current) {
      circleRef.current.remove();
      circleRef.current = null;
    }
  }, [lat, lng, radiusKm]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-300 z-0`}
    />
  );
};
