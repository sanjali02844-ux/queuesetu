import { useEffect, useState } from 'react';
import {
  QrCode,
  RotateCcw,
  ScrollText,
  Send,
  ServerOff,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { CenterItem, SimEvent } from '../types';
import { formatMinutesAgo } from '../utils/format';

interface DemoPanelProps {
  centers: CenterItem[];
  onDataChanged: () => void;
}

export default function DemoPanel({ centers, onDataChanged }: DemoPanelProps) {
  const [selectedCenterId, setSelectedCenterId] = useState<string>('');
  const [events, setEvents] = useState<SimEvent[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function fetchEvents() {
    try {
      const res = await fetch('/api/sim/events');
      if (!res.ok) return;
      const data = await res.json();
      setEvents(data.events || []);
    } catch {
      // ignore transient poll error
    }
  }

  useEffect(() => {
    fetchEvents();
  }, []);

  // Auto-select first center once centers load
  useEffect(() => {
    if (!selectedCenterId && centers.length > 0) {
      setSelectedCenterId(String(centers[0].id));
    }
  }, [centers, selectedCenterId]);

  async function triggerAction(endpoint: string, actionKey: string, needsCenter = true) {
    if (needsCenter && !selectedCenterId) {
      setToast({ type: 'err', text: 'Select a center first.' });
      return;
    }

    setBusyAction(actionKey);
    setToast(null);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: needsCenter ? JSON.stringify({ center_id: Number(selectedCenterId) }) : undefined,
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: 'err', text: data.error || 'Action failed.' });
      } else {
        setToast({ type: 'ok', text: data.message || 'Scenario executed.' });
        await fetchEvents();
        onDataChanged();
      }
    } catch {
      setToast({ type: 'err', text: 'Network error calling simulator endpoint.' });
    } finally {
      setBusyAction(null);
    }
  }

  function eventBadgeClass(type: string): string {
    switch (type) {
      case 'report_rejected':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'report_flagged':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'report_shadow_ignored':
        return 'bg-neutral-100 text-neutral-700 border-neutral-300';
      case 'sim_spam':
        return 'bg-red-50 text-red-800 border-red-300';
      case 'sim_down':
        return 'bg-neutral-200 text-neutral-800 border-neutral-300';
      case 'sim_lunch':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'sim_rush':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'sim_reset':
        return 'bg-teal-50 text-teal-700 border-teal-200';
      default:
        return 'bg-neutral-100 text-neutral-700 border-neutral-200';
    }
  }

  function eventTitle(type: string): string {
    switch (type) {
      case 'report_rejected':
        return 'Blocked';
      case 'report_flagged':
        return 'Outlier';
      case 'report_shadow_ignored':
        return 'Shadow-ignored';
      case 'sim_spam':
        return 'Spam burst';
      case 'sim_down':
        return 'Server down';
      case 'sim_lunch':
        return 'Lunch break';
      case 'sim_rush':
        return 'Rush hour';
      case 'sim_reset':
        return 'Reset';
      default:
        return type;
    }
  }

  return (
    <div className="h-full overflow-y-auto p-4 pb-24 space-y-5">
      {/* Info card */}
      <div className="rounded-xl bg-teal-50 border border-teal-200 p-4">
        <h2 className="text-sm font-semibold text-teal-900">Demo / Simulator</h2>
        <p className="text-xs text-teal-800 mt-1">
          Trigger realistic scenarios and watch how the trust system responds. All data is simulated (sample data).
        </p>
      </div>

      {/* Center dropdown */}
      <div className="space-y-1.5">
        <label htmlFor="sim-center-select" className="text-xs font-semibold text-neutral-700">
          Center
        </label>
        <select
          id="sim-center-select"
          value={selectedCenterId}
          onChange={(e) => setSelectedCenterId(e.target.value)}
          className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
        >
          <option value="">Select a center…</option>
          {centers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} (~{c.est_wait}m · {c.status})
            </option>
          ))}
        </select>
      </div>

      {/* 2x2 scenario buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={Boolean(busyAction) || !selectedCenterId}
          onClick={() => triggerAction('/api/sim/rush', 'rush')}
          className="min-h-[72px] rounded-xl border border-neutral-200 bg-white p-3 text-left hover:border-teal-400 transition-colors disabled:opacity-50"
        >
          <div className="flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="text-sm font-semibold text-neutral-900">
              {busyAction === 'rush' ? 'Running…' : 'Rush hour'}
            </span>
          </div>
          <p className="text-[11px] text-neutral-500 mt-1">5 high-wait reports</p>
        </button>

        <button
          type="button"
          disabled={Boolean(busyAction) || !selectedCenterId}
          onClick={() => triggerAction('/api/sim/down', 'down')}
          className="min-h-[72px] rounded-xl border border-neutral-200 bg-white p-3 text-left hover:border-teal-400 transition-colors disabled:opacity-50"
        >
          <div className="flex items-center gap-1.5">
            <ServerOff className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="text-sm font-semibold text-neutral-900">
              {busyAction === 'down' ? 'Running…' : 'Server down'}
            </span>
          </div>
          <p className="text-[11px] text-neutral-500 mt-1">Mark counter down</p>
        </button>

        <button
          type="button"
          disabled={Boolean(busyAction) || !selectedCenterId}
          onClick={() => triggerAction('/api/sim/lunch', 'lunch')}
          className="min-h-[72px] rounded-xl border border-neutral-200 bg-white p-3 text-left hover:border-teal-400 transition-colors disabled:opacity-50"
        >
          <div className="flex items-center gap-1.5">
            <UtensilsCrossed className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="text-sm font-semibold text-neutral-900">
              {busyAction === 'lunch' ? 'Running…' : 'Lunch break'}
            </span>
          </div>
          <p className="text-[11px] text-neutral-500 mt-1">Mark on lunch</p>
        </button>

        <button
          type="button"
          disabled={Boolean(busyAction) || !selectedCenterId}
          onClick={() => triggerAction('/api/sim/spam', 'spam')}
          className="min-h-[72px] rounded-xl border border-neutral-200 bg-white p-3 text-left hover:border-teal-400 transition-colors disabled:opacity-50"
        >
          <div className="flex items-center gap-1.5">
            <Send className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="text-sm font-semibold text-neutral-900">
              {busyAction === 'spam' ? 'Blocking…' : 'Spam burst'}
            </span>
          </div>
          <p className="text-[11px] text-neutral-500 mt-1">50 fake far reports</p>
        </button>
      </div>

      {/* Reset button */}
      <button
        type="button"
        disabled={Boolean(busyAction)}
        onClick={() => triggerAction('/api/sim/reset', 'reset', false)}
        className="w-full min-h-[44px] rounded-xl border border-teal-600 text-teal-700 text-sm font-semibold hover:bg-teal-50 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
      >
        <RotateCcw className="w-4 h-4" />
        {busyAction === 'reset' ? 'Resetting…' : 'Reset demo data'}
      </button>

      {toast && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            toast.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Event log */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-neutral-900 flex items-center gap-1.5">
            <ScrollText className="w-4 h-4 text-teal-700" />
            Event log
          </h3>
          {events.length > 0 && (
            <span className="text-[10px] text-neutral-500">{events.length} latest</span>
          )}
        </div>

        {events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-4 text-center text-xs text-neutral-500">
            No events yet. Run a scenario above.
          </div>
        ) : (
          <div className="rounded-xl border border-neutral-200 bg-white divide-y divide-neutral-100 max-h-72 overflow-y-auto">
            {events.map((ev) => (
              <div key={ev.id} className="p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold ${eventBadgeClass(
                      ev.type
                    )}`}
                  >
                    {eventTitle(ev.type)}
                  </span>
                  <span className="text-[10px] text-neutral-400">
                    {formatMinutesAgo(ev.created_at)}
                  </span>
                </div>
                <p className="text-xs text-neutral-800 leading-snug">
                  {ev.payload.summary || ev.payload.reason || 'Event logged.'}
                </p>
                {ev.center_name && !ev.payload.summary && (
                  <p className="text-[10px] text-neutral-500">
                    {ev.center_name}
                    {ev.payload.device ? ` · device: ${ev.payload.device}` : ''}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Telegram Link preview card */}
      <div className="rounded-xl bg-white border border-neutral-200 p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-20 h-20 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center shrink-0">
            <QrCode className="w-11 h-11 text-neutral-700" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-neutral-900">
                Telegram Bot — coming soon
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 font-medium">
                Preview only
              </span>
            </div>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Live Telegram sync: check nearest center, report waits, and get alerts right from chat.
            </p>
            <a
              href="https://t.me/QueueSetuBot"
              target="_blank"
              rel="noreferrer"
              className="inline-block text-[11px] font-medium text-teal-700 hover:underline"
            >
              t.me/QueueSetuBot
            </a>
          </div>
        </div>
        <div className="rounded-lg bg-neutral-50 border border-neutral-100 p-2.5 text-[11px] text-neutral-700 space-y-1 font-mono">
          <p>/near — nearest centers with live waits</p>
          <p>/report — report a wait in chat</p>
          <p>/subscribe — daily best-hours alerts</p>
        </div>
      </div>

      <p className="text-center text-[11px] text-neutral-400">
        Sample data for demonstration
      </p>
    </div>
  );
}
