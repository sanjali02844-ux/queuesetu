import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Clock,
  MapPin,
  ShieldAlert,
  X,
} from 'lucide-react';
import { CenterItem, CenterStatus } from '../types';
import { getDeviceFingerprint } from '../utils/device';

interface ReportModalProps {
  center: CenterItem;
  userLocation: { lat: number; lng: number } | null;
  onClose: () => void;
  onSubmitted: () => void;
}

const WAIT_BUCKETS = [
  { label: '<15 min', sub: 'Quick queue', minutes: 10, color: 'hover:border-emerald-400' },
  { label: '15–30 min', sub: 'Short wait', minutes: 22, color: 'hover:border-amber-400' },
  { label: '30–60 min', sub: 'Busy counter', minutes: 45, color: 'hover:border-orange-400' },
  { label: '60+ min', sub: 'Heavy rush', minutes: 75, color: 'hover:border-red-400' },
];

const STATUS_OPTIONS: { value: CenterStatus; desc: string }[] = [
  { value: 'Open', desc: 'Counters running normally' },
  { value: 'Lunch Break', desc: 'Staff on scheduled break' },
  { value: 'Server Down', desc: 'Portal/biometric outage' },
  { value: 'Closed', desc: 'Office closed for visitors' },
];

interface SubmitResult {
  ok: boolean;
  message: string;
  subtext?: string;
  variant: 'success' | 'warning' | 'error';
}

export default function ReportModal({
  center,
  userLocation,
  onClose,
  onSubmitted,
}: ReportModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedWait, setSelectedWait] = useState<number>(WAIT_BUCKETS[0].minutes);
  const [selectedWaitLabel, setSelectedWaitLabel] = useState<string>(WAIT_BUCKETS[0].label);
  const [selectedStatus, setSelectedStatus] = useState<CenterStatus>('Open');
  const [demoGpsOverride, setDemoGpsOverride] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);

  async function handleSubmit() {
    setSubmitting(true);
    setResult(null);

    try {
      const payload = {
        center_id: center.id,
        device_fingerprint: getDeviceFingerprint(),
        wait_minutes: selectedWait,
        status: selectedStatus,
        lat: demoGpsOverride ? center.lat : userLocation?.lat ?? null,
        lng: demoGpsOverride ? center.lng : userLocation?.lng ?? null,
        demo_gps_override: demoGpsOverride,
      };

      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setResult({
          ok: false,
          variant: 'error',
          message: data.reason || data.error || 'Report could not be submitted.',
          subtext:
            data.distance_m !== undefined
              ? `Detected distance: ${data.distance_m >= 1000 ? `${(data.distance_m / 1000).toFixed(1)} km` : `${data.distance_m} m`} (limit: 300 m). Enable Demo GPS Override below to test.`
              : undefined,
        });
        return;
      }

      if (data.shadow_ignored) {
        setResult({
          ok: true,
          variant: 'warning',
          message: 'Report received (shadow-ignored)',
          subtext: data.reason || 'Your device trust score is below 0.30, so live estimate was not changed.',
        });
      } else if (data.is_flagged) {
        setResult({
          ok: true,
          variant: 'warning',
          message: 'Report saved with low weight (flagged outlier)',
          subtext: `${data.reason || 'Unusually high compared to recent median.'} Updated estimate: ~${data.state?.est_wait ?? center.est_wait} min.`,
        });
      } else {
        setResult({
          ok: true,
          variant: 'success',
          message: 'Thanks! Live queue updated.',
          subtext: `New estimate: ~${data.state?.est_wait ?? selectedWait} min · Device trust: ${Number(data.trust_score ?? 1).toFixed(2)}`,
        });
      }

      onSubmitted();
    } catch {
      setResult({
        ok: false,
        variant: 'error',
        message: 'Network error submitting report. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[1200] bg-black/50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {step > 1 && !result && (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                aria-label="Back"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-neutral-600 hover:bg-neutral-100"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-neutral-900">Report wait time</h3>
              <p className="text-[11px] text-neutral-500 truncate">{center.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper dots */}
        {!result && (
          <div className="px-4 pt-3 flex items-center gap-2">
            {[1, 2, 3].map((n) => (
              <div key={n} className="flex-1 flex items-center gap-2">
                <div
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    step >= n ? 'bg-teal-600' : 'bg-neutral-200'
                  }`}
                />
              </div>
            ))}
            <span className="text-[10px] font-medium text-neutral-500 shrink-0">
              Step {step} of 3
            </span>
          </div>
        )}

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4">
          {/* Geofence notice */}
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2">
            <MapPin className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-[11px] text-amber-900 leading-relaxed">
              <strong>You must be within 300m</strong> of this office to submit a verified report.
              Far-away submissions are automatically rejected and logged.
            </div>
          </div>

          {result ? (
            <div className="space-y-4 py-2">
              <div
                className={`rounded-xl border p-4 flex items-start gap-3 ${
                  result.variant === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : result.variant === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {result.variant === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : result.variant === 'warning' ? (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="text-sm font-semibold">{result.message}</p>
                  {result.subtext && <p className="text-xs opacity-90">{result.subtext}</p>}
                </div>
              </div>

              <div className="flex gap-2">
                {!result.ok && (
                  <button
                    type="button"
                    onClick={() => setResult(null)}
                    className="flex-1 min-h-[44px] rounded-xl border border-teal-600 text-teal-700 text-sm font-semibold hover:bg-teal-50"
                  >
                    Try again
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 min-h-[44px] rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700"
                >
                  Done
                </button>
              </div>
            </div>
          ) : step === 1 ? (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-neutral-900 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-teal-700" />
                1. How long is the wait right now?
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {WAIT_BUCKETS.map((b) => {
                  const active = selectedWait === b.minutes;
                  return (
                    <button
                      key={b.label}
                      type="button"
                      onClick={() => {
                        setSelectedWait(b.minutes);
                        setSelectedWaitLabel(b.label);
                        setStep(2);
                      }}
                      className={`min-h-[72px] rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? 'border-teal-600 bg-teal-50/70'
                          : `border-neutral-200 bg-white ${b.color}`
                      }`}
                    >
                      <p className="text-sm font-bold text-neutral-900">{b.label}</p>
                      <p className="text-[11px] text-neutral-500 mt-0.5">{b.sub}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : step === 2 ? (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-neutral-900">
                2. What is the counter / server status?
              </p>
              <div className="space-y-2">
                {STATUS_OPTIONS.map((opt) => {
                  const active = selectedStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setSelectedStatus(opt.value);
                        setStep(3);
                      }}
                      className={`w-full min-h-[54px] rounded-xl border px-3.5 py-2.5 text-left transition-colors flex items-center justify-between ${
                        active
                          ? 'border-teal-600 bg-teal-50/70'
                          : 'border-neutral-200 bg-white hover:border-teal-400'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-neutral-900">{opt.value}</p>
                        <p className="text-[11px] text-neutral-500">{opt.desc}</p>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border-2 ${
                          active ? 'border-teal-600 bg-teal-600' : 'border-neutral-300'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm font-semibold text-neutral-900">3. Confirm & submit</p>

              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Center</span>
                  <span className="font-semibold text-neutral-900 text-right max-w-[65%] truncate">
                    {center.name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Wait bucket</span>
                  <span className="font-semibold text-neutral-900">
                    {selectedWaitLabel} (~{selectedWait} min)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Status</span>
                  <span className="font-semibold text-neutral-900">{selectedStatus}</span>
                </div>
              </div>

              {/* Demo GPS Override toggle */}
              <label className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-3.5 py-3 cursor-pointer min-h-[48px]">
                <div>
                  <p className="text-xs font-semibold text-neutral-900">
                    Demo GPS Override (At Center)
                  </p>
                  <p className="text-[10px] text-neutral-500">
                    Bypass the 300m check for testing from anywhere
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={demoGpsOverride}
                  onClick={() => setDemoGpsOverride((v) => !v)}
                  className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                    demoGpsOverride ? 'bg-teal-600' : 'bg-neutral-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      demoGpsOverride ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </label>

              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="w-full min-h-[48px] rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 transition-colors disabled:opacity-60"
              >
                {submitting ? 'Submitting report…' : 'Submit Report'}
              </button>
            </div>
          )}

          {/* Allow toggling override directly even if retrying from step 1/2 */}
          {!result && step < 3 && (
            <label className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 cursor-pointer">
              <span className="text-[11px] font-medium text-neutral-700">
                Demo GPS Override (At Center)
              </span>
              <input
                type="checkbox"
                checked={demoGpsOverride}
                onChange={(e) => setDemoGpsOverride(e.target.checked)}
                className="w-4 h-4 accent-teal-600"
              />
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
