import { useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';

interface PlaceSearchInputProps {
  regionCode?: string;
  onPlaceSelected: (place: {
    name: string;
    address: string;
    location: { lat: number; lng: number };
  }) => void;
}

export function PlaceSearchInput({ regionCode, onPlaceSelected }: PlaceSearchInputProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const { suggestions, isLoading, selectSuggestion, resetSession } =
    useAutocompleteSuggestions(query, regionCode);

  const handleSelect = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    const place = await selectSuggestion(suggestion);
    if (place?.location) {
      const lat =
        typeof place.location.lat === 'function'
          ? place.location.lat()
          : Number(place.location.lat);
      const lng =
        typeof place.location.lng === 'function'
          ? place.location.lng()
          : Number(place.location.lng);
      onPlaceSelected({
        name: place.displayName || suggestion.placePrediction?.text.text || 'Selected Area',
        address: place.formattedAddress || '',
        location: { lat, lng },
      });
      setQuery(place.displayName || suggestion.placePrediction?.text.text || '');
      setIsOpen(false);
    }
  };

  return (
    <div className="relative">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Search street, area, or station..."
          aria-label="Search area or fuel station"
          className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900 transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              resetSession();
              setIsOpen(false);
            }}
            aria-label="Clear search"
            className="absolute right-2.5 p-0.5 text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {isOpen && query.trim().length >= 2 && (suggestions.length > 0 || isLoading) && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg z-30 max-h-64 overflow-y-auto">
          {isLoading && suggestions.length === 0 ? (
            <div className="px-3.5 py-2.5 text-xs text-slate-500">Searching places...</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {suggestions.map((suggestion, idx) => {
                const label = suggestion.placePrediction?.text.text ?? 'Unknown place';
                return (
                  <li key={`${label}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => void handleSelect(suggestion)}
                      className="w-full text-left px-3.5 py-2.5 text-xs text-slate-700 hover:bg-slate-50 flex items-start gap-2.5 transition-colors"
                    >
                      <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      <span className="leading-snug">{label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
