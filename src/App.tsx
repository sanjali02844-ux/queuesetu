import { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  FlaskConical,
  LocateFixed,
  Map as MapIcon,
} from 'lucide-react';
import { CenterItem, TabKey } from './types';
import MapView from './components/MapView';
import BottomSheet from './components/BottomSheet';
import CenterDetail from './components/CenterDetail';
import ReportModal from './components/ReportModal';
import RecommendView from './components/RecommendView';
import DemoPanel from './components/DemoPanel';

const FILTER_CHIPS = [
  { key: 'all', label: 'All' },
  { key: 'aadhaar', label: 'Aadhaar' },
  { key: 'rto', label: 'RTO' },
  { key: 'tehsil', label: 'Tehsil' },
  { key: 'hospital', label: 'Hospital' },
  { key: 'bank', label: 'Bank' },
];

function getTabFromPath(pathname: string): TabKey {
  if (pathname === '/demo' || pathname.startsWith('/demo/')) return 'demo';
  if (pathname === '/recommend' || pathname.startsWith('/recommend/')) return 'recommend';
  return 'map';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>(() => getTabFromPath(window.location.pathname));
  const [selectedType, setSelectedType] = useState<string>('all');
  const [centers, setCenters] = useState<CenterItem[]>([]);
  const [allCenters, setAllCenters] = useState<CenterItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState<boolean>(false);
  const [focusTick, setFocusTick] = useState<number>(0);

  const [selectedCenter, setSelectedCenter] = useState<CenterItem | null>(null);
  const [reportCenter, setReportCenter] = useState<CenterItem | null>(null);
  const [detailRefreshTick, setDetailRefreshTick] = useState<number>(0);

  // Sync browser URL on tab change so /demo works directly
  const switchTab = useCallback((tab: TabKey) => {
    setActiveTab(tab);
    const nextPath = tab === 'demo' ? '/demo' : tab === 'recommend' ? '/recommend' : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  }, []);

  useEffect(() => {
    const onPop = () => setActiveTab(getTabFromPath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Fetch filtered centers
  const fetchCenters = useCallback(async () => {
    try {
      const params = new URLSearchParams({ type: selectedType });
      if (userLocation) {
        params.set('lat', String(userLocation.lat));
        params.set('lng', String(userLocation.lng));
      }
      const res = await fetch(`/api/centers?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch centers');
      const data = await res.json();
      setCenters(data.centers || []);
      setError(null);
    } catch {
      setError('Could not load centers. Ensure backend server is running.');
    } finally {
      setLoading(false);
    }
  }, [selectedType, userLocation]);

  // Fetch full unfiltered centers for Simulator dropdown
  const fetchAllCenters = useCallback(async () => {
    try {
      const res = await fetch('/api/centers?type=all');
      if (!res.ok) return;
      const data = await res.json();
      setAllCenters(data.centers || []);
    } catch {
      // handled silently
    }
  }, []);

  // Initial load + 15s polling
  useEffect(() => {
    fetchCenters();
    const timer = window.setInterval(fetchCenters, 15000);
    return () => window.clearInterval(timer);
  }, [fetchCenters]);

  useEffect(() => {
    fetchAllCenters();
    const timer = window.setInterval(fetchAllCenters, 15000);
    return () => window.clearInterval(timer);
  }, [fetchAllCenters]);

  function handleNearMe() {
    if (!navigator.geolocation) {
      setUserLocation({ lat: 30.483, lng: 76.593 });
      setFocusTick((t) => t + 1);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setFocusTick((t) => t + 1);
        setLocating(false);
      },
      () => {
        // Fallback to Rajpura center so demo still moves smoothly
        setUserLocation({ lat: 30.483, lng: 76.593 });
        setFocusTick((t) => t + 1);
        setLocating(false);
      },
      { timeout: 6000 }
    );
  }

  function handleDataChanged() {
    fetchCenters();
    fetchAllCenters();
    setDetailRefreshTick((t) => t + 1);
  }

  return (
    <div className="h-screen flex flex-col bg-neutral-50">
      {/* Header matching live site */}
      <header className="shrink-0 bg-teal-800 text-white px-4 pt-3 pb-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center shrink-0">
              <MapIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold leading-tight">QueueSetu</h1>
              <p className="text-[10px] text-teal-200 leading-tight truncate">
                Live queue times · Rajpura–Chandigarh
              </p>
            </div>
          </div>

          <span className="shrink-0 text-[10px] bg-teal-700/60 rounded-full px-2 py-0.5 font-medium">
            Sample Data
          </span>
        </div>

        {/* Filter chips row (Map & Recommend tabs; hidden on Demo tab) */}
        {activeTab !== 'demo' && (
          <div className="flex gap-2 mt-3 overflow-x-auto pb-1 -mx-1 px-1 chips-scroll">
            {FILTER_CHIPS.map((chip) => {
              const active = selectedType === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setSelectedType(chip.key)}
                  className={`shrink-0 min-h-[36px] px-3.5 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? 'bg-white text-teal-800'
                      : 'bg-teal-700/60 text-teal-50 hover:bg-teal-600/60'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}

            {activeTab === 'map' && (
              <button
                type="button"
                onClick={handleNearMe}
                disabled={locating}
                className="shrink-0 min-h-[36px] px-3.5 rounded-full text-xs font-medium bg-teal-600 text-white flex items-center gap-1.5 hover:bg-teal-500 transition-colors disabled:opacity-70"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                {locating ? 'Locating…' : 'Near me'}
              </button>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 relative min-h-0">
        {activeTab === 'map' && (
          <div className="absolute inset-0">
            <MapView
              centers={centers}
              selectedCenterId={selectedCenter?.id ?? null}
              userLocation={userLocation}
              onSelectCenter={(c) => setSelectedCenter(c)}
              focusTick={focusTick}
            />
            <BottomSheet
              centers={centers}
              loading={loading}
              error={error}
              onSelectCenter={(c) => setSelectedCenter(c)}
            />
          </div>
        )}

        {activeTab === 'recommend' && (
          <RecommendView
            selectedType={selectedType}
            userLocation={userLocation}
            onSelectCenter={(c) => setSelectedCenter(c)}
          />
        )}

        {activeTab === 'demo' && (
          <DemoPanel
            centers={allCenters.length > 0 ? allCenters : centers}
            onDataChanged={handleDataChanged}
          />
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="shrink-0 bg-white border-t border-neutral-200 flex z-[900]">
        <button
          type="button"
          onClick={() => switchTab('map')}
          className={`flex-1 min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors ${
            activeTab === 'map'
              ? 'text-teal-700'
              : 'text-neutral-400 hover:text-neutral-600'
          }`}
        >
          <MapIcon className="w-5 h-5" />
          <span>Map</span>
        </button>
        <button
          type="button"
          onClick={() => switchTab('recommend')}
          className={`flex-1 min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors ${
            activeTab === 'recommend'
              ? 'text-teal-700'
              : 'text-neutral-400 hover:text-neutral-600'
          }`}
        >
          <Compass className="w-5 h-5" />
          <span>Recommend</span>
        </button>
        <button
          type="button"
          onClick={() => switchTab('demo')}
          className={`flex-1 min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors ${
            activeTab === 'demo'
              ? 'text-teal-700'
              : 'text-neutral-400 hover:text-neutral-600'
          }`}
        >
          <FlaskConical className="w-5 h-5" />
          <span>Demo</span>
        </button>
      </nav>

      {/* Center Detail Sheet */}
      {selectedCenter && (
        <CenterDetail
          centerId={selectedCenter.id}
          initialCenter={selectedCenter}
          onClose={() => setSelectedCenter(null)}
          onOpenReport={(c) => setReportCenter(c)}
          onSelectCenter={(c) => setSelectedCenter(c)}
          refreshTick={detailRefreshTick}
        />
      )}

      {/* 3-Step Report Modal */}
      {reportCenter && (
        <ReportModal
          center={reportCenter}
          userLocation={userLocation}
          onClose={() => setReportCenter(null)}
          onSubmitted={handleDataChanged}
        />
      )}
    </div>
  );
}
