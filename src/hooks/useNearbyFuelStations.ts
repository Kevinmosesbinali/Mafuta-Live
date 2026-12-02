import { useCallback, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { GoogleStationPlace } from '../types/fuel';
import { haversineMeters } from '../utils/fuelHelpers';
import { detectGmpQuotaError } from '../utils/gmpQuota';

export function useNearbyFuelStations() {
  const placesLib = useMapsLibrary('places');
  const [stations, setStations] = useState<GoogleStationPlace[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [lastSearchCenter, setLastSearchCenter] = useState<{ lat: number; lng: number } | null>(
    null
  );

  const searchNearbyStations = useCallback(
    async (
      center: { lat: number; lng: number },
      radiusMeters = 8000,
      referenceOrigin?: { lat: number; lng: number } | null
    ) => {
      if (!placesLib) return;
      setIsSearching(true);
      setSearchError(null);

      try {
        const clampedRadius = Math.min(Math.max(radiusMeters, 1000), 50000);
        const request: google.maps.places.SearchNearbyRequest & {
          internalUsageAttributionIds?: string[];
        } = {
          fields: [
            'displayName',
            'location',
            'formattedAddress',
            'businessStatus',
            'googleMapsURI',
          ],
          locationRestriction: {
            center,
            radius: clampedRadius,
          },
          includedPrimaryTypes: ['gas_station'],
          maxResultCount: 20,
          rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
          internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
        };

        const { places } = await placesLib.Place.searchNearby(request);
        const originPoint = referenceOrigin ?? center;

        const mapped: GoogleStationPlace[] = (places ?? [])
          .filter((p) => Boolean(p.location))
          .map((p) => {
            const loc = p.location!;
            const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
            const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
            return {
              id: p.id,
              displayName: p.displayName || 'Fuel Station',
              formattedAddress: p.formattedAddress || 'Address unavailable',
              location: { lat, lng },
              businessStatus: p.businessStatus ?? undefined,
              googleMapsURI: p.googleMapsURI ?? undefined,
              distanceMeters: haversineMeters(originPoint, { lat, lng }),
            };
          })
          .sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));

        setStations(mapped);
        setLastSearchCenter(center);
      } catch (err) {
        detectGmpQuotaError(err);
        setSearchError(
          err instanceof Error
            ? err.message
            : 'Unable to fetch nearby fuel stations. Check connection or API quota.'
        );
      } finally {
        setIsSearching(false);
      }
    },
    [placesLib]
  );

  return {
    stations,
    isSearching,
    searchError,
    lastSearchCenter,
    searchNearbyStations,
  };
}
