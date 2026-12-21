import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { CenterItem } from '../types';
import { getMarkerColor } from '../utils/format';

interface MapViewProps {
  centers: CenterItem[];
  selectedCenterId: number | null;
  userLocation: { lat: number; lng: number } | null;
  onSelectCenter: (center: CenterItem) => void;
  focusTick: number;
}

const DEFAULT_CENTER: [number, number] = [30.51, 76.65];
const DEFAULT_ZOOM = 11;

export default function MapView({
  centers,
  selectedCenterId,
  userLocation,
  onSelectCenter,
  focusTick,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectCenter);
  onSelectRef.current = onSelectCenter;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
    });

    // Shift center gently upward so pins sit cleanly above the bottom sheet
    setTimeout(() => {
      map.panBy([0, 95], { animate: false });
    }, 50);

    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  // Render colored L.circleMarker pins whenever centers change
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const c of centers) {
      const color = getMarkerColor(c.est_wait, c.status);
      const isSelected = c.id === selectedCenterId;

      const marker = L.circleMarker([c.lat, c.lng], {
        radius: isSelected ? 12 : 9,
        fillColor: color,
        color: isSelected ? '#0f766e' : '#ffffff',
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: 0.92,
      });

      const waitText =
        c.status === 'Server Down' || c.status === 'Closed'
          ? c.status
          : c.status === 'Lunch Break'
            ? 'Lunch Break'
            : `~${Math.round(c.est_wait)} min`;

      marker.bindTooltip(`${c.name} · ${waitText}`, {
        direction: 'top',
        offset: [0, -8],
      });

      marker.on('click', () => {
        onSelectRef.current(c);
      });

      marker.addTo(layer);
    }
  }, [centers, selectedCenterId]);

  // Render user location dot when available
  useEffect(() => {
    const layer = userLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (userLocation) {
      L.circleMarker([userLocation.lat, userLocation.lng], {
        radius: 7,
        fillColor: '#2563eb',
        color: '#ffffff',
        weight: 2.5,
        opacity: 1,
        fillOpacity: 1,
      })
        .bindTooltip('You are here', { direction: 'top' })
        .addTo(layer);
    }
  }, [userLocation]);

  // Re-center when user clicks "Near me"
  useEffect(() => {
    if (!focusTick || !userLocation || !mapRef.current) return;
    mapRef.current.setView([userLocation.lat, userLocation.lng], 13, { animate: true });
  }, [focusTick, userLocation]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      {/* Compact legend badge */}
      <div className="absolute top-2.5 left-2.5 z-[500] bg-white/95 backdrop-blur-sm border border-neutral-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2.5 text-[10px] font-medium text-neutral-700 pointer-events-none">
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          &lt;15m
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          15–45m
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
          &gt;45m
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-neutral-500" />
          Down
        </span>
      </div>
    </div>
  );
}
