interface GuideViewProps {
  onOpenMap: () => void;
  onOpenReportModal: () => void;
}

export function GuideView({ onOpenMap, onOpenReportModal }: GuideViewProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="text-3xl font-display font-bold text-slate-900 text-balance">
          How Mafuta Live Works
        </h1>
        <p className="text-base text-slate-600 mt-2 max-w-2xl">
          A real-time web platform helping drivers locate stations with active fuel stock, monitor
          queue wait times, and share live pump prices.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="space-y-2">
          <div className="text-xs font-mono font-semibold text-slate-500">01. Live Discovery</div>
          <h2 className="text-lg font-display font-semibold text-slate-900">
            Find Nearby Filling Stations
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Pan anywhere on the map, pick a regional market, or tap Near Me to pull verified
            filling stations along with real-time distances.
          </p>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-mono font-semibold text-slate-500">02. Crowd Verification</div>
          <h2 className="text-lg font-display font-semibold text-slate-900">
            Update Stock &amp; Queue Length
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Motorists at the forecourt report Petrol, Diesel, Paraffin, and LPG availability,
            current queue wait times, and pump prices. Other drivers confirm active sightings.
          </p>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-mono font-semibold text-slate-500">03. Instant Routing</div>
          <h2 className="text-lg font-display font-semibold text-slate-900">
            Drive Straight to Open Pumps
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tap Route on any station to compute driving distance, travel duration, and turn-by-turn
            path directly on the interactive map.
          </p>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-display font-semibold text-slate-900">
            Spot fuel at a station right now?
          </h3>
          <p className="text-sm text-slate-600">
            Your 15-second update saves dozens of drivers from waiting in dry queues.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenMap}
            className="px-4 py-2 text-xs font-semibold border border-slate-200 text-slate-800 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            Back to Map
          </button>
          <button
            type="button"
            onClick={onOpenReportModal}
            className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            Report Fuel Now
          </button>
        </div>
      </div>
    </div>
  );
}
