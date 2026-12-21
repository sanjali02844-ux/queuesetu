import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Clock,
  MapPin,
  MessageSquarePlus,
  Navigation,
  Sparkles,
  X,
} from 'lucide-react';
import { CenterDetailResponse, CenterItem } from '../types';
import { formatDistance, formatHour, formatMinutesAgo, getTypeLabel } from '../utils/format';
import { ConfidenceBar, StatusBadge, WaitBadge } from './Badges';

interface CenterDetailProps {
  centerId: number;
  initialCenter?: CenterItem | null;
  onClose: () => void;
  onOpenReport: (center: CenterItem) => void;
  onSelectCenter: (center: CenterItem) => void;
  refreshTick: number;
}

export default function CenterDetail({
  centerId,
  initialCenter,
  onClose,
  onOpenReport,
  onSelectCenter,
  refreshTick,
}: CenterDetailProps) {
  const [detail, setDetail] = useState<CenterDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/centers/${centerId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load center details');
        return res.json();
      })
      .then((data: CenterDetailResponse) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load details');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [centerId, refreshTick]);

  const center = detail?.center ?? initialCenter;
  const maxWait = Math.max(
    1,
    ...(detail?.hourly_stats?.map((h) => h.avg_wait) ?? [30])
  );
  const bestHourSet = new Set(detail?.best_hours?.map((h) => h.hour) ?? []);

  return (
    <div className="fixed inset-0 z-[1100] bg-black/40 flex items-end sm:items-center justify-center">
      <div
        className="absolute inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full sm:max-w-lg max-h-[88vh] bg-white rounded-t-2xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="shrink-0 px-4 pt-3 pb-3 border-b border-neutral-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] uppercase tracking-wide font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
                {center ? getTypeLabel(center.type) : 'Office'}
              </span>
              {center && <StatusBadge status={center.status} />}
            </div>
            <h2 className="mt-1 text-base font-semibold text-neutral-900 leading-snug">
              {center?.name ?? 'Loading center…'}
            </h2>
            {center && (
              <p className="mt-0.5 text-xs text-neutral-500 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{center.address}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {center && (
            <>
              {/* Live wait card */}
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-neutral-500">Estimated wait</p>
                    <div className="mt-1">
                      <WaitBadge minutes={center.est_wait} status={center.status} />
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-neutral-500 space-y-1">
                    <p className="inline-flex items-center gap-1 justify-end">
                      <Clock className="w-3.5 h-3.5" />
                      Updated {formatMinutesAgo(center.updated_at)}
                    </p>
                    <p>
                      Hours: {center.open_time}–{center.close_time} (Lunch {center.lunch_start}–{center.lunch_end})
                    </p>
                  </div>
                </div>
                <ConfidenceBar confidence={center.confidence} reportCount={center.report_count_30m} />
              </div>

              {/* Best hours summary + bar chart */}
              <div className="rounded-xl border border-neutral-200 bg-white p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-neutral-900 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                    Best hours to visit
                  </h3>
                  <span className="text-[10px] text-neutral-400">4-week sample avg</span>
                </div>

                {loading && !detail ? (
                  <p className="text-xs text-neutral-500 py-3 text-center">Loading hourly stats…</p>
                ) : (
                  <>
                    {detail?.best_hours && detail.best_hours.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {detail.best_hours.map((bh) => (
                          <span
                            key={bh.hour}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium"
                          >
                            {formatHour(bh.hour)} · ~{bh.avg_wait}m
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="pt-2">
                      <div className="h-28 flex items-end justify-between gap-1">
                        {detail?.hourly_stats.map((h) => {
                          const heightPct = Math.max(10, Math.round((h.avg_wait / maxWait) * 100));
                          const isBest = bestHourSet.has(h.hour);
                          return (
                            <div
                              key={h.hour}
                              className="flex-1 flex flex-col items-center justify-end h-full gap-1"
                              title={`${formatHour(h.hour)}: avg ${h.avg_wait} min`}
                            >
                              <span className="text-[9px] text-neutral-500 leading-none">
                                {h.avg_wait}
                              </span>
                              <div className="w-full flex-1 flex items-end">
                                <div
                                  className={`w-full rounded-t-md transition-all ${
                                    isBest ? 'bg-emerald-500' : h.avg_wait > 40 ? 'bg-red-400' : 'bg-teal-500/80'
                                  }`}
                                  style={{ height: `${heightPct}%` }}
                                />
                              </div>
                              <span className="text-[9px] text-neutral-500 leading-none">
                                {h.hour > 12 ? `${h.hour - 12}p` : h.hour === 12 ? '12p' : `${h.hour}a`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Nearby faster alternatives */}
              {detail?.alternatives && detail.alternatives.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-neutral-900">
                    Nearby faster alternatives
                  </h3>
                  <div className="space-y-2">
                    {detail.alternatives.map((alt) => (
                      <button
                        key={alt.id}
                        type="button"
                        onClick={() => onSelectCenter(alt)}
                        className="w-full min-h-[52px] rounded-xl border border-neutral-200 bg-white hover:border-teal-400 px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-neutral-900 truncate">
                            {alt.name}
                          </p>
                          <p className="text-[11px] text-neutral-500 flex items-center gap-2 mt-0.5">
                            <span>{getTypeLabel(alt.type)}</span>
                            <span className="inline-flex items-center gap-0.5">
                              <Navigation className="w-3 h-3" />
                              {formatDistance(alt.distance_m, alt.distance_km)}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <WaitBadge minutes={alt.est_wait} status={alt.status} />
                          <ArrowRight className="w-3.5 h-3.5 text-neutral-400" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky footer Report button */}
        <div className="shrink-0 p-3 border-t border-neutral-200 bg-white">
          <button
            type="button"
            disabled={!center}
            onClick={() => center && onOpenReport(center)}
            className="w-full min-h-[48px] rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <MessageSquarePlus className="w-4 h-4" />
            Report current wait
          </button>
        </div>
      </div>
    </div>
  );
}
