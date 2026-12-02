import { FUEL_LABELS, STOCK_META } from '../constants/regions';
import type {
  CurrencyCode,
  FuelType,
  GoogleStationPlace,
  StationFuelReport,
} from '../types/fuel';
import { formatPrice, formatRelativeTime } from '../utils/fuelHelpers';

interface PriceWatchViewProps {
  reports: StationFuelReport[];
  stationsById: Record<string, GoogleStationPlace>;
  activeCurrency: CurrencyCode;
  onOpenReportModal: () => void;
}

const FUEL_TYPES: FuelType[] = ['petrol', 'diesel', 'paraffin', 'lpg'];

export function PriceWatchView({
  reports,
  stationsById,
  activeCurrency,
  onOpenReportModal,
}: PriceWatchViewProps) {
  // Latest report per station
  const latestByPlace: Record<string, StationFuelReport> = {};
  for (const r of reports) {
    if (!latestByPlace[r.placeId]) {
      latestByPlace[r.placeId] = r;
    }
  }
  const latestList = Object.values(latestByPlace);

  const fuelAggregates = FUEL_TYPES.map((ft) => {
    const matchingCurrency = latestList.filter(
      (r) =>
        r.currency === activeCurrency &&
        r.fuels[ft]?.pricePerLitre &&
        (r.fuels[ft]?.pricePerLitre ?? 0) > 0
    );
    const prices = matchingCurrency.map((r) => r.fuels[ft].pricePerLitre as number);
    const avg = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : undefined;
    const min = prices.length ? Math.min(...prices) : undefined;
    const max = prices.length ? Math.max(...prices) : undefined;
    const availableCount = latestList.filter((r) => r.fuels[ft]?.status === 'available').length;
    const outCount = latestList.filter((r) => r.fuels[ft]?.status === 'out').length;
    return { fuel: ft, avg, min, max, sampleCount: prices.length, availableCount, outCount };
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Pump Price &amp; Supply Watch
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Live averages aggregated strictly from verified motorist reports ({activeCurrency}).
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenReportModal}
          className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          Log Pump Price
        </button>
      </div>

      {/* 4-column summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {fuelAggregates.map((row) => (
          <div
            key={row.fuel}
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-2"
          >
            <div className="text-xs font-semibold text-slate-500">
              {FUEL_LABELS[row.fuel]}
            </div>
            <div className="text-2xl font-display font-bold text-slate-900 font-mono tabular-nums">
              {formatPrice(row.avg, activeCurrency)}
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {row.sampleCount > 0
                ? `${formatPrice(row.min, activeCurrency)} – ${formatPrice(row.max, activeCurrency)} (${row.sampleCount} reports)`
                : 'No price reports yet'}
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center gap-3 text-xs font-mono tabular-nums">
              <span className="text-emerald-700">{row.availableCount} in stock</span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="text-red-700">{row.outCount} dry</span>
            </div>
          </div>
        ))}
      </div>

      {/* Reported stations table */}
      {latestList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <h2 className="text-base font-display font-semibold text-slate-900">
            No station price data logged yet
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Report pump prices at nearby stations from the Live Map to populate regional averages
            and station comparisons.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Station</th>
                  <th className="py-3 px-4 text-right">Petrol</th>
                  <th className="py-3 px-4 text-right">Diesel</th>
                  <th className="py-3 px-4 text-right">Paraffin</th>
                  <th className="py-3 px-4 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {latestList.map((r) => {
                  const station = stationsById[r.placeId];
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {station?.displayName ?? 'Reported Station'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {station?.formattedAddress ?? r.areaLabel ?? r.placeId}
                        </div>
                      </td>
                      {(['petrol', 'diesel', 'paraffin'] as FuelType[]).map((ft) => {
                        const off = r.fuels[ft];
                        const meta = STOCK_META[off.status];
                        return (
                          <td
                            key={ft}
                            className="py-3 px-4 text-right font-mono tabular-nums text-xs"
                          >
                            {off.pricePerLitre ? (
                              <span className="font-semibold text-slate-900">
                                {formatPrice(off.pricePerLitre, r.currency)}
                              </span>
                            ) : (
                              <span className={meta.textClass}>{meta.shortLabel}</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                        {formatRelativeTime(r.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
