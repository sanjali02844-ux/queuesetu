import { CenterStatus, CenterType } from '../types';

export function formatMinutesAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins === 1) return '1 min ago';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function formatDistance(distanceM?: number, distanceKm?: number): string {
  if (distanceM !== undefined) {
    if (distanceM < 1000) return `${Math.round(distanceM)} m`;
    return `${(distanceM / 1000).toFixed(1)} km`;
  }
  if (distanceKm !== undefined) {
    if (distanceKm < 1) return `${Math.round(distanceKm * 1000)} m`;
    return `${distanceKm.toFixed(1)} km`;
  }
  return '—';
}

export function formatHour(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return '12 PM';
  return `${hour - 12} PM`;
}

export function getTypeLabel(type: CenterType | string): string {
  switch (type.toLowerCase()) {
    case 'aadhaar':
      return 'Aadhaar';
    case 'rto':
      return 'RTO';
    case 'tehsil':
      return 'Tehsil';
    case 'hospital':
      return 'Hospital';
    case 'bank':
      return 'Bank';
    default:
      return type;
  }
}

export function getMarkerColor(estWait: number, status: CenterStatus | string): string {
  if (status === 'Server Down' || status === 'Closed' || status === 'Lunch Break') {
    return '#6b7280'; // grey
  }
  if (estWait < 15) return '#10b981'; // green
  if (estWait <= 45) return '#f59e0b'; // amber
  return '#ef4444'; // red
}
