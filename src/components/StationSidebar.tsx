import { CheckCircle2, ExternalLink, Navigation, Plus } from 'lucide-react';
import { FUEL_LABELS, QUEUE_META, REGION_PRESETS, STOCK_META } from '../constants/regions';
import type {
  FuelType,
  GoogleStationPlace,
  RegionPreset,
  StationFuelReport,
  StockStatus,
} from '../types/fuel';
import {
  formatDistance,
  formatPrice,
  formatRelativeTime,
  getOverallStationStatus,
} from '../utils/fuelHelpers';
import { PlaceSearchInput } from './PlaceSearchInput';

interface StationSidebarProps {
  activeRegion: RegionPreset;
  stations: GoogleStationPlace[];
  reportsByPlaceId: Record<string, StationFuelReport>;
  selectedStationId: string | null;
  activeFuelFilter: FuelType | 'all';
  activeStockFilter: StockStatus | 'all';
  isSearching: boolean;
  searchError: string | null;
  onSelectRegion: (region: RegionPreset) => void;
  onPlaceSelected: (place: {
    name: string;
    address: string;
    location: { lat: number; lng: number };
  }) => void;
  onChangeFuelFilter: (fuel: FuelType | 'all') => void;
  onChangeStockFilter: (stock: StockStatus | 'all') => void;
  onSelectStation: (station: GoogleStationPlace) => void;
  onRequestRoute: (station: GoogleStationPlace) => void;
  onOpenReportModal: (station: GoogleStationPlace) => void;
  onConfirmReport: (reportId: string) => void;
  onRetrySearch: () => void;
}

const FUEL_FILTER_OPTIONS: Array<{ id: FuelType | 'all'; label: string }> = [
  { id: 'all', label: 'All Fuels' },
  { id: 'petrol', label: 'Petrol' },
  { id: 'diesel', label: 'Diesel' },
  { id: 'paraffin', label: 'Paraffin' },
  { id: 'lpg', label: 'LPG' },
];

const STOCK_FILTER_OPTIONS: Array<{ id: StockStatus | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'available', label: 'In Stock' },
  { id: 'low', label: 'Low' },
  { id: 'out', label: 'Dry' },
];

export function StationSidebar({
  activeRegion,
  stations,
  reportsByPlaceId,
  selectedStationId,
  activeFuelFilter,
  activeStockFilter,
  isSearching,
  searchError,
  onSelectRegion,
  onPlaceSelected,
  onChangeFuelFilter,
  onChangeStockFilter,
  onSelectStation,
  onRequestRoute,
  onOpenReportModal,
  onConfirmReport,
  onRetrySearch,
}: StationSidebarProps) {
  const filteredStations = stations.filter((station) => {
    const report = reportsByPlaceId[station.id] ?? null;
    const status = getOverallStationStatus(report, activeFuelFilter);
    if (activeStockFilter !== 'all' && status !== activeStockFilter) {
      return false;
    }
    return true;
  });

  const reportedCount = stations.filter((s) => Boolean(reportsByPlaceId[s.id])).length;
  const inStockCount = stations.filter(
    (s) => getOverallStationStatus(reportsByPlaceId[s.id] ?? null, activeFuelFilter) === 'available'
  ).length;

  return (
    <aside className="w-full lg:w-[420px] xl:w-[440px] shrink-0 bg-white border-r border-slate-200 flex flex-col h-full overflow-hidden">
      {/* Location & Search Controls */}
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="region-select" className="text-xs font-semibold text-slate-600">
            Market Area
          </label>
          <select
            id="region-select"
            value={activeRegion.id}
            onChange={(e) => {
              const found = REGION_PRESETS.find((r) => r.id === e.target.value);
              if (found) onSelectRegion(found);
            }}
            className="text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-slate-900"
          >
            {REGION_PRESETS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}, {r.country} ({r.currency})
              </option>
            ))}
          </select>
        </div>

        <PlaceSearchInput
          regionCode={activeRegion.regionCode}
          onPlaceSelected={onPlaceSelected}
        />

        {/* Fuel filter segmented buttons */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {FUEL_FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeFuelFilter(opt.id)}
              className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeFuelFilter === opt.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Availability filter segmented buttons + unboxed count summary */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {STOCK_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeStockFilter(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  activeStockFilter === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
            {inStockCount}/{stations.length} active
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
          <span>{stations.length} nearby stations</span>
          <span aria-hidden="true">·</span>
          <span>{reportedCount} live reports</span>
        </div>
      </div>

      {/* Station List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
        {isSearching && stations.length === 0 ? (
          <div className="p-4 space-y-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="py-2 animate-pulse space-y-2">
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
                <div className="h-3 bg-slate-100 rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : searchError ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">Could not load stations</p>
            <p className="text-xs text-slate-500">{searchError}</p>
            <button
              type="button"
              onClick={onRetrySearch}
              className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              Try Again
            </button>
          </div>
        ) : filteredStations.length === 0 ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">
              No stations match these filters
            </p>
            <p className="text-xs text-slate-500">
              Pan the map to another area or reset your availability filter to view all nearby fuel
              stations.
            </p>
            {activeStockFilter !== 'all' && (
              <button
                type="button"
                onClick={() => onChangeStockFilter('all')}
                className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
              >
                Show All Stations
              </button>
            )}
          </div>
        ) : (
          filteredStations.map((station) => {
            const report = reportsByPlaceId[station.id] ?? null;
            const status = getOverallStationStatus(report, activeFuelFilter);
            const statusMeta = STOCK_META[status];
            const isSelected = selectedStationId === station.id;

            const fuelEntries = report
              ? (['petrol', 'diesel', 'paraffin', 'lpg'] as FuelType[]).filter(
                  (ft) => report.fuels[ft]?.status && report.fuels[ft].status !== 'unknown'
                )
              : [];

            return (
              <div
                key={station.id}
                onClick={() => onSelectStation(station)}
                className={`p-4 cursor-pointer transition-colors ${
                  isSelected ? 'bg-slate-50' : 'bg-white hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-display font-semibold text-slate-900 truncate">
                      {station.displayName}
                    </h3>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {station.formattedAddress}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 ${statusMeta.textClass}`}
                  >
                    {statusMeta.label}
                  </span>
                </div>

                {/* Unboxed metadata row */}
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
                  <span>{formatDistance(station.distanceMeters)}</span>
                  <span aria-hidden="true">·</span>
                  {report ? (
                    <>
                      <span>{formatRelativeTime(report.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={QUEUE_META[report.queue].textClass}>
                        {QUEUE_META[report.queue].label}
                      </span>
                    </>
                  ) : (
                    <span>Unreported</span>
                  )}
                </div>

                {/* Fuel matrix line */}
                {report && fuelEntries.length > 0 && (
                  <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 text-xs border-t border-slate-100 pt-2">
                    {fuelEntries.map((ft) => {
                      const offering = report.fuels[ft];
                      const fMeta = STOCK_META[offering.status];
                      return (
                        <div key={ft} className="flex items-center justify-between gap-2">
                          <span className="text-slate-600">{FUEL_LABELS[ft]}</span>
                          <span className={`font-mono tabular-nums font-medium ${fMeta.textClass}`}>
                            {offering.pricePerLitre
                              ? formatPrice(offering.pricePerLitre, report.currency)
                              : fMeta.shortLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {report?.note && (
                  <p className="mt-2 text-xs text-slate-600 line-clamp-2">{report.note}</p>
                )}

                {/* Action row */}
                <div
                  className="mt-3 flex items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenReportModal(station)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Update
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestRoute(station)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Route
                    </button>
                    {report && (
                      <button
                        type="button"
                        onClick={() => onConfirmReport(report.id)}
                        title="Confirm this report is still accurate"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap font-mono tabular-nums"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        {report.confirmations}
                      </button>
                    )}
                  </div>

                  {station.googleMapsURI && (
                    <a
                      href={station.googleMapsURI}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap"
                      title="Open in Google Maps"
                    >
                      Maps
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
