import { ChevronRight, Clock, Navigation } from 'lucide-react';
import { CenterItem } from '../types';
import { formatDistance, formatMinutesAgo, getTypeLabel } from '../utils/format';
import { StatusBadge, WaitBadge } from './Badges';

interface BottomSheetProps {
  centers: CenterItem[];
  loading: boolean;
  error: string | null;
  onSelectCenter: (center: CenterItem) => void;
}

export default function BottomSheet({
  centers,
  loading,
  error,
  onSelectCenter,
}: BottomSheetProps) {
  return (
    <div className="absolute bottom-0 inset-x-0 z-[1000] bg-white rounded-t-2xl shadow-[0_-4px_16px_rgba(0,0,0,0.08)] p-3 max-h-[38vh] overflow-y-auto border-t border-neutral-100">
      <div className="w-10 h-1 rounded-full bg-neutral-300 mx-auto mb-2" />

      <div className="space-y-2">
        {loading && centers.length === 0 ? (
          <p className="text-xs text-neutral-500 text-center py-4">Loading centers…</p>
        ) : error && centers.length === 0 ? (
          <p className="text-xs text-red-600 text-center py-4">{error}</p>
        ) : centers.length === 0 ? (
          <p className="text-xs text-neutral-500 text-center py-4">No centers match this filter.</p>
        ) : (
          centers.map((center) => (
            <button
              key={center.id}
              type="button"
              onClick={() => onSelectCenter(center)}
              className="w-full min-h-[60px] text-left rounded-xl border border-neutral-200 bg-white hover:border-teal-400 active:bg-teal-50/40 px-3 py-2.5 transition-colors flex items-center justify-between gap-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-semibold text-neutral-900 truncate max-w-[210px] sm:max-w-none">
                    {center.name}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 flex-wrap text-[11px] text-neutral-500">
                  <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 font-medium">
                    {getTypeLabel(center.type)}
                  </span>
                  <StatusBadge status={center.status} />
                  <span className="inline-flex items-center gap-0.5">
                    <Navigation className="w-3 h-3" />
                    {formatDistance(center.distance_m, center.distance_km)}
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <Clock className="w-3 h-3" />
                    {formatMinutesAgo(center.updated_at)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <WaitBadge minutes={center.est_wait} status={center.status} />
                <ChevronRight className="w-4 h-4 text-neutral-400" />
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
