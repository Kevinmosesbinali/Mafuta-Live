import { useCallback, useEffect, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import type { MapCameraChangedEvent } from '@vis.gl/react-google-maps';
import { Compass, Navigation, RefreshCw } from 'lucide-react';
import { QUEUE_META, STOCK_META } from '../constants/regions';
import type {
  FuelType,
  GoogleStationPlace,
  StationFuelReport,
} from '../types/fuel';
import {
  formatDistance,
  formatPrice,
  formatRelativeTime,
  getOverallStationStatus,
  getPrimaryPrice,
  haversineMeters,
} from '../utils/fuelHelpers';
import { RouteOverlay } from './RouteOverlay';
import type { RouteSummary } from './RouteOverlay';

interface FuelMapProps {
  center: { lat: number; lng: number };
  zoom: number;
  userLocation: { lat: number; lng: number } | null;
  stations: GoogleStationPlace[];
  reportsByPlaceId: Record<string, StationFuelReport>;
  selectedStationId: string | null;
  activeFuelFilter: FuelType | 'all';
  routeDestination: GoogleStationPlace | null;
  lastSearchCenter: { lat: number; lng: number } | null;
  isSearching: boolean;
  onSelectStation: (station: GoogleStationPlace | null) => void;
  onSearchArea: (center: { lat: number; lng: number }, radiusMeters: number) => void;
  onRequestRoute: (station: GoogleStationPlace) => void;
  onClearRoute: () => void;
  onOpenReportModal: (station: GoogleStationPlace) => void;
  onLocateUser: () => void;
}

interface StationMarkerProps {
  station: GoogleStationPlace;
  report: StationFuelReport | null;
  isSelected: boolean;
  activeFuelFilter: FuelType | 'all';
  onSelect: (station: GoogleStationPlace) => void;
  onRequestRoute: (station: GoogleStationPlace) => void;
  onOpenReportModal: (station: GoogleStationPlace) => void;
  onCloseInfo: () => void;
}

function StationMarker({
  station,
  report,
  isSelected,
  activeFuelFilter,
  onSelect,
  onRequestRoute,
  onOpenReportModal,
  onCloseInfo,
}: StationMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const status = getOverallStationStatus(report, activeFuelFilter);
  const meta = STOCK_META[status];
  const primaryPrice = getPrimaryPrice(report, activeFuelFilter);

  const badgeText =
    primaryPrice.price !== undefined
      ? formatPrice(primaryPrice.price, primaryPrice.currency)
      : meta.shortLabel;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={station.location}
        title={station.displayName}
        zIndex={isSelected ? 50 : status === 'available' ? 30 : 10}
        onClick={() => onSelect(station)}
      >
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium shadow-sm transition-transform duration-150 cursor-pointer select-none ${
            isSelected ? 'scale-110 ring-2 ring-slate-900 ring-offset-1' : 'hover:scale-105'
          }`}
          style={{
            backgroundColor: meta.pinBg,
            borderColor: meta.pinBorder,
            color: '#ffffff',
          }}
        >
          <span className="font-mono tabular-nums whitespace-nowrap">{badgeText}</span>
        </div>
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onCloseInfo} maxWidth={300}>
          <div className="p-1 text-slate-900 min-w-[230px]">
            <div className="font-display font-semibold text-sm text-slate-900 leading-snug">
              {station.displayName}
            </div>
            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
              {station.formattedAddress}
            </p>

            <div className="mt-2.5 pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
              <span className="text-slate-500 font-mono tabular-nums">
                {report ? formatRelativeTime(report.createdAt) : 'No report yet'}
              </span>
            </div>

            {report && (
              <div className="mt-1.5 text-xs text-slate-600 flex items-center gap-1.5">
                <span className={QUEUE_META[report.queue].textClass}>
                  {QUEUE_META[report.queue].label}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {QUEUE_META[report.queue].waitHint}
                </span>
              </div>
            )}

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenReportModal(station)}
                className="flex-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Update Fuel
              </button>
              <button
                type="button"
                onClick={() => onRequestRoute(station)}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Directions
              </button>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function MapViewportController({
  center,
  zoom,
  onInitialReady,
  onCameraMove,
}: {
  center: { lat: number; lng: number };
  zoom: number;
  onInitialReady: (center: { lat: number; lng: number }, radiusMeters: number) => void;
  onCameraMove: (center: { lat: number; lng: number }, radiusMeters: number) => void;
}) {
  const map = useMap();
  const [hasInitialized, setHasInitialized] = useState(false);

  useEffect(() => {
    if (!map) return;
    map.panTo(center);
    map.setZoom(zoom);
  }, [map, center, zoom]);

  useEffect(() => {
    if (!map || hasInitialized) return;
    const listener = google.maps.event.addListenerOnce(map, 'idle', () => {
      const bounds = map.getBounds();
      const mapCenter = map.getCenter();
      if (mapCenter && bounds) {
        const ne = bounds.getNorthEast();
        const sw = bounds.getSouthWest();
        const diameter = haversineMeters(
          { lat: ne.lat(), lng: ne.lng() },
          { lat: sw.lat(), lng: sw.lng() }
        );
        onInitialReady(
          { lat: mapCenter.lat(), lng: mapCenter.lng() },
          Math.min(diameter / 2, 50000)
        );
        setHasInitialized(true);
      }
    });
    return () => {
      google.maps.event.removeListener(listener);
    };
  }, [map, hasInitialized, onInitialReady]);

  const handleCameraChanged = useCallback(
    (ev: MapCameraChangedEvent) => {
      const bounds = ev.detail.bounds;
      const c = ev.detail.center;
      const diameter = haversineMeters(
        { lat: bounds.north, lng: bounds.east },
        { lat: bounds.south, lng: bounds.west }
      );
      onCameraMove({ lat: c.lat, lng: c.lng }, Math.min(diameter / 2, 50000));
    },
    [onCameraMove]
  );

  useEffect(() => {
    if (!map) return;
    const sub = map.addListener('idle', () => {
      const bounds = map.getBounds();
      const c = map.getCenter();
      if (bounds && c) {
        const ne = bounds.getNorthEast();
        const sw = bounds.getSouthWest();
        const diameter = haversineMeters(
          { lat: ne.lat(), lng: ne.lng() },
          { lat: sw.lat(), lng: sw.lng() }
        );
        onCameraMove({ lat: c.lat(), lng: c.lng() }, Math.min(diameter / 2, 50000));
      }
    });
    return () => {
      google.maps.event.removeListener(sub);
    };
  }, [map, onCameraMove]);

  void handleCameraChanged;
  return null;
}

export function FuelMap({
  center,
  zoom,
  userLocation,
  stations,
  reportsByPlaceId,
  selectedStationId,
  activeFuelFilter,
  routeDestination,
  lastSearchCenter,
  isSearching,
  onSelectStation,
  onSearchArea,
  onRequestRoute,
  onClearRoute,
  onOpenReportModal,
  onLocateUser,
}: FuelMapProps) {
  const [viewportCenter, setViewportCenter] = useState<{ lat: number; lng: number }>(center);
  const [viewportRadius, setViewportRadius] = useState<number>(8000);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const handleCameraMove = useCallback(
    (nextCenter: { lat: number; lng: number }, nextRadius: number) => {
      setViewportCenter(nextCenter);
      setViewportRadius(nextRadius);
    },
    []
  );

  const showSearchThisArea =
    lastSearchCenter !== null &&
    haversineMeters(viewportCenter, lastSearchCenter) > 1400 &&
    !isSearching;

  const routeOrigin = userLocation ?? center;

  return (
    <div className="relative w-full h-full min-h-[420px] bg-slate-100">
      <GoogleMap
        defaultCenter={center}
        defaultZoom={zoom}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        disableDefaultUI={false}
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="w-full h-full"
        onClick={() => onSelectStation(null)}
      >
        <MapViewportController
          center={center}
          zoom={zoom}
          onInitialReady={onSearchArea}
          onCameraMove={handleCameraMove}
        />

        {userLocation && (
          <AdvancedMarker position={userLocation} title="Your location" zIndex={60}>
            <div className="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-md" />
          </AdvancedMarker>
        )}

        {stations.map((station) => (
          <StationMarker
            key={station.id}
            station={station}
            report={reportsByPlaceId[station.id] ?? null}
            isSelected={selectedStationId === station.id}
            activeFuelFilter={activeFuelFilter}
            onSelect={(st) => onSelectStation(st)}
            onRequestRoute={onRequestRoute}
            onOpenReportModal={onOpenReportModal}
            onCloseInfo={() => onSelectStation(null)}
          />
        ))}

        <RouteOverlay
          origin={routeDestination ? routeOrigin : null}
          destination={routeDestination ? routeDestination.location : null}
          onRouteComputed={setRouteSummary}
          onRouteError={setRouteError}
          onRouteLoading={setRouteLoading}
        />
      </GoogleMap>

      {/* Top center map control: Search This Area */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
        {showSearchThisArea && (
          <button
            type="button"
            onClick={() => onSearchArea(viewportCenter, viewportRadius)}
            className="flex items-center gap-2 px-4 py-2 bg-white text-slate-900 border border-slate-200 rounded-lg shadow-md text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Search This Area
          </button>
        )}
      </div>

      {/* Bottom right GPS locate control */}
      <div className="absolute bottom-6 right-4 z-10 flex flex-col gap-2">
        <button
          type="button"
          onClick={onLocateUser}
          title="Center on my location"
          className="flex items-center gap-2 px-3.5 py-2.5 bg-white text-slate-900 border border-slate-200 rounded-lg shadow-md text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          <Compass className="w-4 h-4 text-slate-700" />
          Near Me
        </button>
      </div>

      {/* Active Route summary banner */}
      {routeDestination && (
        <div className="absolute bottom-6 left-4 z-10 max-w-sm bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 text-slate-900">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <Navigation className="w-3.5 h-3.5 shrink-0" />
                <span>Route to Station</span>
              </div>
              <p className="text-sm font-display font-semibold text-slate-900 truncate mt-0.5">
                {routeDestination.displayName}
              </p>
              {routeLoading && (
                <p className="text-xs text-slate-500 mt-1">Calculating driving route...</p>
              )}
              {routeError && <p className="text-xs text-red-600 mt-1">{routeError}</p>}
              {routeSummary && !routeLoading && (
                <p className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
                  {formatDistance(routeSummary.distanceMeters)} ·{' '}
                  {Math.max(1, Math.round(routeSummary.durationMillis / 60000))} min drive
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClearRoute}
              className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md whitespace-nowrap"
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
