import { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { REGION_PRESETS } from './constants/regions';
import { FeedView } from './components/FeedView';
import { FuelMap } from './components/FuelMap';
import { GuideView } from './components/GuideView';
import { PriceWatchView } from './components/PriceWatchView';
import { ReportModal } from './components/ReportModal';
import { StationSidebar } from './components/StationSidebar';
import { useNearbyFuelStations } from './hooks/useNearbyFuelStations';
import type {
  FuelType,
  GoogleStationPlace,
  RegionPreset,
  StationFuelReport,
  StockStatus,
} from './types/fuel';
import { getOverallStationStatus } from './utils/fuelHelpers';

type ActiveTab = 'map' | 'feed' | 'prices' | 'guide';

const BUILD_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

function MafutaWorkspace() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('map');
  const [mobilePane, setMobilePane] = useState<'map' | 'list'>('map');
  const [activeRegion, setActiveRegion] = useState<RegionPreset>(REGION_PRESETS[0]);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>(
    REGION_PRESETS[0].center
  );
  const [mapZoom, setMapZoom] = useState<number>(REGION_PRESETS[0].defaultZoom);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [routeDestination, setRouteDestination] = useState<GoogleStationPlace | null>(null);
  const [activeFuelFilter, setActiveFuelFilter] = useState<FuelType | 'all'>('all');
  const [activeStockFilter, setActiveStockFilter] = useState<StockStatus | 'all'>('all');

  const [reports, setReports] = useState<StationFuelReport[]>([]);
  const [sseConnected, setSseConnected] = useState(false);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportTargetStation, setReportTargetStation] = useState<GoogleStationPlace | null>(null);

  const { stations, isSearching, searchError, lastSearchCenter, searchNearbyStations } =
    useNearbyFuelStations();

  // Load initial crowd-sourced reports & subscribe to live SSE feed
  useEffect(() => {
    let active = true;

    fetch('/api/reports')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load reports'))))
      .then((data: { reports?: StationFuelReport[] }) => {
        if (active && Array.isArray(data.reports)) {
          setReports(data.reports);
        }
      })
      .catch((err) => {
        console.error('Error loading reports:', err);
      });

    const source = new EventSource('/api/events');
    source.addEventListener('connected', () => {
      if (active) setSseConnected(true);
    });
    source.addEventListener('report_created', (event) => {
      try {
        const created = JSON.parse((event as MessageEvent).data) as StationFuelReport;
        setReports((prev) =>
          prev.some((r) => r.id === created.id) ? prev : [created, ...prev]
        );
      } catch {
        // Ignore malformed event
      }
    });
    source.addEventListener('report_confirmed', (event) => {
      try {
        const updated = JSON.parse((event as MessageEvent).data) as StationFuelReport;
        setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      } catch {
        // Ignore malformed event
      }
    });
    source.onerror = () => {
      if (active) setSseConnected(false);
    };

    return () => {
      active = false;
      source.close();
    };
  }, []);

  const reportsByPlaceId = useMemo(() => {
    const map: Record<string, StationFuelReport> = {};
    for (const r of reports) {
      if (!map[r.placeId]) {
        map[r.placeId] = r;
      }
    }
    return map;
  }, [reports]);

  const stationsById = useMemo(() => {
    const dict: Record<string, GoogleStationPlace> = {};
    for (const s of stations) {
      dict[s.id] = s;
    }
    return dict;
  }, [stations]);

  const visibleStations = useMemo(() => {
    if (activeStockFilter === 'all') return stations;
    return stations.filter(
      (s) =>
        getOverallStationStatus(reportsByPlaceId[s.id] ?? null, activeFuelFilter) ===
        activeStockFilter
    );
  }, [stations, reportsByPlaceId, activeFuelFilter, activeStockFilter]);

  const handleSearchArea = useCallback(
    (center: { lat: number; lng: number }, radiusMeters: number) => {
      void searchNearbyStations(center, radiusMeters, userLocation);
    },
    [searchNearbyStations, userLocation]
  );

  const handleSelectRegion = useCallback(
    (region: RegionPreset) => {
      setActiveRegion(region);
      setMapCenter(region.center);
      setMapZoom(region.defaultZoom);
      setSelectedStationId(null);
      setRouteDestination(null);
      void searchNearbyStations(region.center, 8000, userLocation);
    },
    [searchNearbyStations, userLocation]
  );

  const handlePlaceSelected = useCallback(
    (place: { name: string; address: string; location: { lat: number; lng: number } }) => {
      setMapCenter(place.location);
      setMapZoom(14);
      setSelectedStationId(null);
      setRouteDestination(null);
      void searchNearbyStations(place.location, 7000, userLocation);
    },
    [searchNearbyStations, userLocation]
  );

  const handleLocateUser = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationNotice('Geolocation is not supported by your browser.');
      return;
    }
    setLocationNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(coords);
        setMapCenter(coords);
        setMapZoom(14);
        void searchNearbyStations(coords, 7000, coords);
      },
      () => {
        setLocationNotice('Location permission denied. Pick a city or search an area instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [searchNearbyStations]);

  const handleConfirmReport = useCallback(async (reportId: string) => {
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(reportId)}/confirm`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = (await res.json()) as { report: StationFuelReport };
        setReports((prev) =>
          prev.map((r) => (r.id === data.report.id ? data.report : r))
        );
      }
    } catch (err) {
      console.error('Failed to confirm report:', err);
    }
  }, []);

  const handleOpenReportModal = useCallback((station: GoogleStationPlace | null) => {
    setReportTargetStation(station);
    setReportModalOpen(true);
  }, []);

  const handleReportSubmitted = useCallback((report: StationFuelReport) => {
    setReports((prev) => (prev.some((r) => r.id === report.id) ? prev : [report, ...prev]));
  }, []);

  const handleJumpToStation = useCallback(
    (station: GoogleStationPlace) => {
      setActiveTab('map');
      setMobilePane('map');
      setMapCenter(station.location);
      setMapZoom(15);
      setSelectedStationId(station.id);
      if (!stationsById[station.id]) {
        void searchNearbyStations(station.location, 6000, userLocation);
      }
    },
    [stationsById, searchNearbyStations, userLocation]
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-8 shrink-0 z-30">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#live-map"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('map');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Mafuta Live
        </a>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {(
            [
              { id: 'map', label: 'Live Map' },
              { id: 'feed', label: 'Station Feed' },
              { id: 'prices', label: 'Price Watch' },
              { id: 'guide', label: 'How It Works' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === item.id
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => handleOpenReportModal(stations.find((s) => s.id === selectedStationId) ?? stations[0] ?? null)}
            className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Report Fuel
          </button>
        </div>
      </header>

      {/* Mobile navigation + pane switch (compact, <= 15% mobile viewport) */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-4 text-xs font-medium">
          {(
            [
              { id: 'map', label: 'Map' },
              { id: 'feed', label: 'Feed' },
              { id: 'prices', label: 'Prices' },
              { id: 'guide', label: 'Guide' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 ${
                activeTab === item.id
                  ? 'text-slate-900 font-semibold underline underline-offset-4'
                  : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {activeTab === 'map' && (
          <div className="flex items-center bg-slate-100 p-0.5 rounded-md shrink-0">
            <button
              type="button"
              onClick={() => setMobilePane('map')}
              className={`px-2.5 py-1 text-xs font-medium rounded ${
                mobilePane === 'map' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Map
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('list')}
              className={`px-2.5 py-1 text-xs font-medium rounded ${
                mobilePane === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              List ({stations.length})
            </button>
          </div>
        )}
      </div>

      {locationNotice && (
        <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 text-xs text-slate-700 flex items-center justify-between gap-4">
          <span>{locationNotice}</span>
          <button
            type="button"
            onClick={() => setLocationNotice(null)}
            className="text-slate-900 font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content */}
      {activeTab === 'map' && (
        <main className="flex-1 flex flex-col lg:flex-row h-[calc(100vh-4rem)] overflow-hidden">
          <div
            className={`${
              mobilePane === 'list' ? 'flex' : 'hidden'
            } lg:flex flex-col h-full w-full lg:w-auto overflow-hidden`}
          >
            <StationSidebar
              activeRegion={activeRegion}
              stations={stations}
              reportsByPlaceId={reportsByPlaceId}
              selectedStationId={selectedStationId}
              activeFuelFilter={activeFuelFilter}
              activeStockFilter={activeStockFilter}
              isSearching={isSearching}
              searchError={searchError}
              onSelectRegion={handleSelectRegion}
              onPlaceSelected={handlePlaceSelected}
              onChangeFuelFilter={setActiveFuelFilter}
              onChangeStockFilter={setActiveStockFilter}
              onSelectStation={(st) => {
                setSelectedStationId(st.id);
                setMapCenter(st.location);
                setMapZoom(15);
                setMobilePane('map');
              }}
              onRequestRoute={(st) => {
                setRouteDestination(st);
                setSelectedStationId(st.id);
                setMobilePane('map');
              }}
              onOpenReportModal={(st) => handleOpenReportModal(st)}
              onConfirmReport={(id) => void handleConfirmReport(id)}
              onRetrySearch={() => void searchNearbyStations(mapCenter, 8000, userLocation)}
            />
          </div>

          <section
            aria-label="Interactive Fuel Map"
            className={`${
              mobilePane === 'map' ? 'block' : 'hidden'
            } lg:block flex-1 h-full relative`}
          >
            <FuelMap
              center={mapCenter}
              zoom={mapZoom}
              userLocation={userLocation}
              stations={visibleStations}
              reportsByPlaceId={reportsByPlaceId}
              selectedStationId={selectedStationId}
              activeFuelFilter={activeFuelFilter}
              routeDestination={routeDestination}
              lastSearchCenter={lastSearchCenter}
              isSearching={isSearching}
              onSelectStation={(st) => setSelectedStationId(st?.id ?? null)}
              onSearchArea={handleSearchArea}
              onRequestRoute={(st) => setRouteDestination(st)}
              onClearRoute={() => setRouteDestination(null)}
              onOpenReportModal={(st) => handleOpenReportModal(st)}
              onLocateUser={handleLocateUser}
            />
          </section>
        </main>
      )}

      {activeTab === 'feed' && (
        <main className="flex-1 overflow-y-auto">
          <FeedView
            reports={reports}
            stationsById={stationsById}
            sseConnected={sseConnected}
            onConfirmReport={(id) => void handleConfirmReport(id)}
            onJumpToStation={handleJumpToStation}
            onOpenReportModal={() => handleOpenReportModal(stations[0] ?? null)}
          />
        </main>
      )}

      {activeTab === 'prices' && (
        <main className="flex-1 overflow-y-auto">
          <PriceWatchView
            reports={reports}
            stationsById={stationsById}
            activeCurrency={activeRegion.currency}
            onOpenReportModal={() => handleOpenReportModal(stations[0] ?? null)}
          />
        </main>
      )}

      {activeTab === 'guide' && (
        <main className="flex-1 overflow-y-auto">
          <GuideView
            onOpenMap={() => setActiveTab('map')}
            onOpenReportModal={() => handleOpenReportModal(stations[0] ?? null)}
          />
        </main>
      )}

      {reportModalOpen && (
        <ReportModal
          stations={stations}
          initialStation={reportTargetStation}
          defaultCurrency={activeRegion.currency}
          existingReport={
            reportTargetStation ? reportsByPlaceId[reportTargetStation.id] ?? null : null
          }
          onClose={() => setReportModalOpen(false)}
          onSubmitted={handleReportSubmitted}
        />
      )}
    </div>
  );
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [mapsApiKey, setMapsApiKey] = useState<string>(BUILD_MAPS_API_KEY);
  const [configChecked, setConfigChecked] = useState<boolean>(Boolean(BUILD_MAPS_API_KEY));

  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  useEffect(() => {
    if (BUILD_MAPS_API_KEY) return;
    let active = true;
    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Config unavailable'))))
      .then((data: { googleMapsApiKey?: string }) => {
        if (active && data.googleMapsApiKey) {
          setMapsApiKey(data.googleMapsApiKey);
        }
      })
      .catch(() => {
        // Ignore; fallback UI will guide setup
      })
      .finally(() => {
        if (active) setConfigChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {!configChecked ? (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 text-slate-600 text-sm">
          Loading Mafuta Live...
        </div>
      ) : !mapsApiKey ? (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 text-slate-900">
          <div className="max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
            <h1 className="text-lg font-display font-bold">Google Maps API Key Missing</h1>
            <p className="text-sm text-slate-600">
              Set <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">VITE_GOOGLE_MAPS_API_KEY</code>{' '}
              (or <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">GOOGLE_MAPS_API_KEY</code>)
              in your hosting environment variables and redeploy or restart the web service.
            </p>
          </div>
        </div>
      ) : (
        <APIProvider
          apiKey={mapsApiKey}
          libraries={['places', 'marker', 'routes', 'geometry']}
          language="en"
        >
          <MafutaWorkspace />
        </APIProvider>
      )}
    </>
  );
}
