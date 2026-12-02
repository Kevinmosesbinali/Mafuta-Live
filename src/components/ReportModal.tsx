import { useState } from 'react';
import { X } from 'lucide-react';
import { FUEL_LABELS, QUEUE_META } from '../constants/regions';
import type {
  CurrencyCode,
  FuelOffering,
  FuelType,
  GoogleStationPlace,
  QueueLevel,
  StationFuelReport,
  StockStatus,
} from '../types/fuel';

interface ReportModalProps {
  stations: GoogleStationPlace[];
  initialStation: GoogleStationPlace | null;
  defaultCurrency: CurrencyCode;
  existingReport: StationFuelReport | null;
  onClose: () => void;
  onSubmitted: (report: StationFuelReport) => void;
}

const STOCK_OPTIONS: Array<{ value: StockStatus; label: string }> = [
  { value: 'available', label: 'In Stock' },
  { value: 'low', label: 'Low' },
  { value: 'out', label: 'Dry' },
  { value: 'unknown', label: 'Unknown' },
];

const QUEUE_OPTIONS: QueueLevel[] = ['none', 'short', 'medium', 'long', 'closed'];
const CURRENCY_OPTIONS: CurrencyCode[] = ['MWK', 'KES', 'TZS', 'UGX', 'USD'];
const FUEL_TYPES: FuelType[] = ['petrol', 'diesel', 'paraffin', 'lpg'];

export function ReportModal({
  stations,
  initialStation,
  defaultCurrency,
  existingReport,
  onClose,
  onSubmitted,
}: ReportModalProps) {
  const [selectedPlaceId, setSelectedPlaceId] = useState<string>(
    initialStation?.id ?? stations[0]?.id ?? ''
  );
  const [fuels, setFuels] = useState<Record<FuelType, FuelOffering>>(() => ({
    petrol: existingReport?.fuels.petrol ?? { status: 'available' },
    diesel: existingReport?.fuels.diesel ?? { status: 'available' },
    paraffin: existingReport?.fuels.paraffin ?? { status: 'unknown' },
    lpg: existingReport?.fuels.lpg ?? { status: 'unknown' },
  }));
  const [queue, setQueue] = useState<QueueLevel>(existingReport?.queue ?? 'short');
  const [currency, setCurrency] = useState<CurrencyCode>(
    existingReport?.currency ?? defaultCurrency
  );
  const [note, setNote] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeStation = stations.find((s) => s.id === selectedPlaceId) ?? initialStation;

  const updateFuelStatus = (fuel: FuelType, status: StockStatus) => {
    setFuels((prev) => ({
      ...prev,
      [fuel]: { ...prev[fuel], status },
    }));
  };

  const updateFuelPrice = (fuel: FuelType, raw: string) => {
    const parsed = raw.trim() === '' ? undefined : Number(raw);
    setFuels((prev) => ({
      ...prev,
      [fuel]: {
        ...prev[fuel],
        pricePerLitre: parsed !== undefined && Number.isFinite(parsed) ? parsed : undefined,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlaceId) {
      setError('Please select a fuel station first.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placeId: selectedPlaceId,
          areaLabel: activeStation?.formattedAddress?.split(',').slice(-2).join(',').trim(),
          fuels,
          queue,
          currency,
          note,
          reporterName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit report.');
      }
      onSubmitted(data.report as StationFuelReport);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="report-modal-title" className="text-lg font-display font-semibold text-slate-900">
              Report Live Fuel Status
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Updates broadcast immediately to motorists on Mafuta Live.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="p-1.5 text-slate-400 hover:text-slate-800 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 overflow-y-auto space-y-5">
          {/* Station picker */}
          <div>
            <label htmlFor="station-picker" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Fuel Station
            </label>
            {stations.length > 0 ? (
              <select
                id="station-picker"
                value={selectedPlaceId}
                onChange={(e) => setSelectedPlaceId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.displayName} — {s.formattedAddress}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Waiting for nearby stations to load on the map before reporting.
              </p>
            )}
          </div>

          {/* Currency & Fuel Matrix */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700">
                Fuel Stock &amp; Pump Price (per Litre / kg)
              </span>
              <select
                aria-label="Currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="text-xs font-mono font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2 py-1"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {FUEL_TYPES.map((ft) => (
                <div
                  key={ft}
                  className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <span className="text-sm font-medium text-slate-900 w-24">
                    {FUEL_LABELS[ft]}
                  </span>

                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md">
                    {STOCK_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateFuelStatus(ft, opt.value)}
                        className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          fuels[ft].status === opt.value
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder={`Price (${currency})`}
                    value={fuels[ft].pricePerLitre ?? ''}
                    onChange={(e) => updateFuelPrice(ft, e.target.value)}
                    disabled={fuels[ft].status === 'out' || fuels[ft].status === 'unknown'}
                    className="w-28 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:border-slate-900"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Queue Status */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Current Queue Length
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {QUEUE_OPTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQueue(q)}
                  className={`px-2.5 py-2 text-xs font-medium rounded-lg border text-left transition-colors ${
                    queue === q
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-semibold truncate">{QUEUE_META[q].label}</div>
                  <div
                    className={`text-[11px] font-mono ${
                      queue === q ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {QUEUE_META[q].waitHint}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Note & Reporter */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="report-note" className="block text-xs font-semibold text-slate-700 mb-1">
                Field Note (optional)
              </label>
              <input
                id="report-note"
                type="text"
                maxLength={240}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Tanker just offloaded, 3 pumps active"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label htmlFor="reporter-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Your Name / Tag
              </label>
              <input
                id="reporter-name"
                type="text"
                maxLength={40}
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Motorist"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !selectedPlaceId}
              className="px-5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? 'Publishing...' : 'Publish Live Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
