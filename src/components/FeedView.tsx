import { useEffect, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { CheckCircle2, MapPin, Plus } from 'lucide-react';
import { FUEL_LABELS, QUEUE_META, STOCK_META } from '../constants/regions';
import type {
  FuelType,
  GoogleStationPlace,
  StationFuelReport,
} from '../types/fuel';
import { formatPrice, formatRelativeTime } from '../utils/fuelHelpers';
import { detectGmpQuotaError } from '../utils/gmpQuota';

interface FeedViewProps {
  reports: StationFuelReport[];
  stationsById: Record<string, GoogleStationPlace>;
  sseConnected: boolean;
  onConfirmReport: (reportId: string) => void;
  onJumpToStation: (place: GoogleStationPlace) => void;
  onOpenReportModal: () => void;
}

export function FeedView({
  reports,
  stationsById,
  sseConnected,
  onConfirmReport,
  onJumpToStation,
  onOpenReportModal,
}: FeedViewProps) {
  const placesLib = useMapsLibrary('places');
  const [resolvedNames, setResolvedNames] = useState<
    Record<string, { displayName: string; formattedAddress: string; location?: { lat: number; lng: number } }>
  >({});

  // Resolve display names from Google Places API (New) for any reported placeId not in the current map viewport
  useEffect(() => {
    if (!placesLib || reports.length === 0) return;
    const missingIds = Array.from(new Set(reports.map((r) => r.placeId))).filter(
      (id) => !stationsById[id] && !resolvedNames[id]
    );
    if (missingIds.length === 0) return;

    let cancelled = false;
    const batch = missingIds.slice(0, 8);

    void Promise.all(
      batch.map(async (id) => {
        try {
          const place = new placesLib.Place({ id });
          await place.fetchFields({
            fields: ['displayName', 'formattedAddress', 'location'],
          });
          if (cancelled) return;
          const loc = place.location;
          setResolvedNames((prev) => ({
            ...prev,
            [id]: {
              displayName: place.displayName || 'Fuel Station',
              formattedAddress: place.formattedAddress || '',
              location: loc
                ? {
                    lat: typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat),
                    lng: typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng),
                  }
                : undefined,
            },
          }));
        } catch (err) {
          detectGmpQuotaError(err);
        }
      })
    );

    return () => {
      cancelled = true;
    };
  }, [placesLib, reports, stationsById, resolvedNames]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Live Community Fuel Feed
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Chronological motorist reports synced in real time across active stations.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs font-mono text-slate-500">
            {sseConnected ? 'Live stream connected' : 'Stream reconnecting...'}
          </span>
          <button
            type="button"
            onClick={onOpenReportModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Report
          </button>
        </div>
      </div>

      {reports.length === 0 ? (
        <div className="py-16 text-center max-w-md mx-auto space-y-3">
          <h2 className="text-base font-display font-semibold text-slate-900">
            No live fuel reports yet
          </h2>
          <p className="text-sm text-slate-500">
            Select a station on the map or click below to publish the first live fuel stock and
            queue update for drivers nearby.
          </p>
          <button
            type="button"
            onClick={onOpenReportModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Submit First Report
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {reports.map((report) => {
            const station = stationsById[report.placeId];
            const resolved = resolvedNames[report.placeId];
            const displayName =
              station?.displayName ?? resolved?.displayName ?? 'Fuel Station';
            const address =
              station?.formattedAddress ??
              resolved?.formattedAddress ??
              report.areaLabel ??
              'Location verified via Google Maps';

            const fuelKeys = (['petrol', 'diesel', 'paraffin', 'lpg'] as FuelType[]).filter(
              (ft) => report.fuels[ft]?.status !== 'unknown'
            );

            return (
              <article key={report.id} className="py-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h2 className="text-base font-display font-semibold text-slate-900">
                      {displayName}
                    </h2>
                    <span className="text-xs text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      {formatRelativeTime(report.createdAt)}
                    </span>
                    <span className="text-xs text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-600">by {report.reporterName}</span>
                  </div>

                  <p className="text-xs text-slate-500">{address}</p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs">
                    {fuelKeys.map((ft) => {
                      const offering = report.fuels[ft];
                      const meta = STOCK_META[offering.status];
                      return (
                        <div key={ft} className="flex items-center gap-1.5">
                          <span className="text-slate-600 font-medium">{FUEL_LABELS[ft]}:</span>
                          <span className={`font-semibold ${meta.textClass}`}>
                            {meta.label}
                          </span>
                          {offering.pricePerLitre && (
                            <span className="font-mono tabular-nums text-slate-700">
                              ({formatPrice(offering.pricePerLitre, report.currency)})
                            </span>
                          )}
                        </div>
                      );
                    })}
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-600 font-medium">Queue:</span>
                      <span className={`font-semibold ${QUEUE_META[report.queue].textClass}`}>
                        {QUEUE_META[report.queue].label}
                      </span>
                    </div>
                  </div>

                  {report.note && (
                    <p className="text-sm text-slate-700 pt-1">{report.note}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onConfirmReport(report.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors font-mono tabular-nums whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Confirm ({report.confirmations})
                  </button>
                  {(station || resolved?.location) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (station) {
                          onJumpToStation(station);
                        } else if (resolved?.location) {
                          onJumpToStation({
                            id: report.placeId,
                            displayName,
                            formattedAddress: address,
                            location: resolved.location,
                          });
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Show on Map
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
