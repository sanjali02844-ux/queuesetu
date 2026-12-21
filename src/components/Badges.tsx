import { CenterStatus } from '../types';

export function StatusBadge({ status }: { status: CenterStatus | string }) {
  const styles =
    status === 'Open'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : status === 'Lunch Break'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : status === 'Server Down'
          ? 'bg-neutral-100 text-neutral-700 border-neutral-300'
          : 'bg-neutral-100 text-neutral-600 border-neutral-300';

  const dot =
    status === 'Open'
      ? 'bg-emerald-500'
      : status === 'Lunch Break'
        ? 'bg-amber-500'
        : 'bg-neutral-500';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-medium whitespace-nowrap ${styles}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {status}
    </span>
  );
}

export function WaitBadge({ minutes, status }: { minutes: number; status?: CenterStatus | string }) {
  const isInactive = status === 'Server Down' || status === 'Closed' || status === 'Lunch Break';
  const color = isInactive
    ? 'bg-neutral-100 text-neutral-600 border-neutral-200'
    : minutes < 15
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : minutes <= 45
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-red-50 text-red-700 border-red-200';

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-bold whitespace-nowrap ${color}`}>
      {isInactive && status === 'Server Down' ? 'Paused' : `~${Math.round(minutes)} min`}
    </span>
  );
}

export function ConfidenceBar({ confidence, reportCount }: { confidence: number; reportCount: number }) {
  const pct = Math.max(8, Math.min(100, Math.round(confidence * 100)));
  const label = confidence >= 0.75 ? 'High' : confidence >= 0.5 ? 'Medium' : 'Low';
  const barColor =
    confidence >= 0.75 ? 'bg-teal-600' : confidence >= 0.5 ? 'bg-amber-500' : 'bg-neutral-400';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-neutral-600">
        <span>
          Confidence: <strong className="text-neutral-800">{label}</strong> ({pct}%)
        </span>
        <span>{reportCount} reports / 30m</span>
      </div>
      <div className="w-full h-2 rounded-full bg-neutral-100 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
