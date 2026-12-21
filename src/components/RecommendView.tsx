import { useState } from 'react';
import { Award, Car, ChevronRight, Clock, Info } from 'lucide-react';
import { CenterItem, RecommendationItem } from '../types';
import { getTypeLabel } from '../utils/format';
import { StatusBadge } from './Badges';

interface RecommendViewProps {
  selectedType: string;
  userLocation: { lat: number; lng: number } | null;
  onSelectCenter: (center: CenterItem) => void;
}

const DEFAULT_LAT = 30.51;
const DEFAULT_LNG = 76.65;

export default function RecommendView({
  selectedType,
  userLocation,
  onSelectCenter,
}: RecommendViewProps) {
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  async function handleFindBest() {
    setLoading(true);
    setError(null);

    try {
      const lat = userLocation?.lat ?? DEFAULT_LAT;
      const lng = userLocation?.lng ?? DEFAULT_LNG;
      const params = new URLSearchParams({
        type: selectedType,
        lat: String(lat),
        lng: String(lng),
      });
      const res = await fetch(`/api/recommend?${params.toString()}`);
      if (!res.ok) throw new Error('Request failed');
      const data = await res.json();
      setRecommendations(data.recommendations || []);
      setHasSearched(true);
    } catch {
      setError('Could not load recommendations. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto p-4 pb-24 space-y-4">
      <button
        type="button"
        disabled={loading}
        onClick={handleFindBest}
        className="w-full min-h-[48px] rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 transition-colors disabled:opacity-60"
      >
        {loading ? 'Finding best centers…' : 'Where should I go?'}
      </button>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {!hasSearched && !loading && !error && (
        <div className="rounded-xl bg-teal-50 border border-teal-200 p-4 text-xs text-teal-900 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Smart ranking for {selectedType === 'all' ? 'all offices' : getTypeLabel(selectedType)}</p>
            <p className="text-teal-800 leading-relaxed">
              Score = live wait + travel time (25 km/h avg) + 60 if server is down + 30 if lunch is within 20 min.
              {userLocation
                ? ' Using your current GPS location.'
                : ' Using Rajpura–Banur midpoint (tap "Near me" on Map for GPS).'}
            </p>
          </div>
        </div>
      )}

      {hasSearched && recommendations.length === 0 && !loading && (
        <p className="text-xs text-neutral-500 text-center py-6">
          No matching centers found for this service type.
        </p>
      )}

      {recommendations.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-neutral-700 uppercase tracking-wide flex items-center gap-1.5">
              <Award className="w-4 h-4 text-teal-700" />
              Top {recommendations.length} recommended
            </h2>
            <span className="text-[10px] text-neutral-400">Lowest score wins</span>
          </div>

          {recommendations.map((rec, idx) => (
            <button
              key={rec.id}
              type="button"
              onClick={() => onSelectCenter(rec)}
              className={`w-full text-left rounded-xl border bg-white p-3.5 transition-colors hover:border-teal-400 space-y-2.5 ${
                idx === 0 ? 'border-teal-500 ring-1 ring-teal-500/20' : 'border-neutral-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex items-start gap-2.5">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                      idx === 0
                        ? 'bg-teal-600 text-white'
                        : idx === 1
                          ? 'bg-teal-100 text-teal-800'
                          : 'bg-neutral-100 text-neutral-700'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-900 leading-snug">
                      {rec.name}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 font-medium">
                        {getTypeLabel(rec.type)}
                      </span>
                      <StatusBadge status={rec.status} />
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-[10px] uppercase tracking-wide text-neutral-400 font-medium">
                    Score
                  </p>
                  <p className="text-lg font-bold text-teal-700 leading-tight">{rec.score}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-2.5 py-1.5">
                  <p className="text-neutral-400 text-[10px] flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Wait
                  </p>
                  <p className="font-semibold text-neutral-900">{rec.est_wait} min</p>
                </div>
                <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-2.5 py-1.5">
                  <p className="text-neutral-400 text-[10px] flex items-center gap-1">
                    <Car className="w-3 h-3" /> Travel
                  </p>
                  <p className="font-semibold text-neutral-900">
                    {rec.travel_min} min ({rec.distance_km.toFixed(1)} km)
                  </p>
                </div>
                <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-2.5 py-1.5">
                  <p className="text-neutral-400 text-[10px]">Penalty</p>
                  <p className="font-semibold text-neutral-900">
                    +{rec.server_down_penalty + rec.lunch_penalty}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-neutral-100">
                <p className="text-[11px] text-neutral-600">{rec.reason}</p>
                <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
