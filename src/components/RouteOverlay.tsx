import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { detectGmpQuotaError } from '../utils/gmpQuota';

export interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

interface RouteOverlayProps {
  origin: { lat: number; lng: number } | null;
  destination: { lat: number; lng: number } | null;
  onRouteComputed: (summary: RouteSummary | null) => void;
  onRouteError: (error: string | null) => void;
  onRouteLoading: (loading: boolean) => void;
}

export function RouteOverlay({
  origin,
  destination,
  onRouteComputed,
  onRouteError,
  onRouteLoading,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!routesLib || !map || !origin || !destination) {
      onRouteComputed(null);
      onRouteError(null);
      onRouteLoading(false);
      return;
    }

    let cancelled = false;
    onRouteLoading(true);
    onRouteError(null);

    const request = {
      origin,
      destination,
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
    };

    const routeApi = routesLib.Route as unknown as {
      computeRoutes: (req: typeof request) => Promise<{
        routes?: Array<{
          createPolylines: () => google.maps.Polyline[];
          viewport?: google.maps.LatLngBounds;
          distanceMeters?: number;
          durationMillis?: number;
        }>;
      }>;
    };

    routeApi
      .computeRoutes(request)
      .then((res) => {
        if (cancelled) return;
        onRouteLoading(false);
        const primaryRoute = res.routes?.[0];
        if (!primaryRoute) {
          onRouteError('No driving route available between these points.');
          onRouteComputed(null);
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#0f172a',
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, { top: 80, right: 60, bottom: 80, left: 60 });
        }

        onRouteComputed({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        detectGmpQuotaError(err);
        onRouteLoading(false);
        onRouteComputed(null);
        onRouteError(
          err instanceof Error ? err.message : 'Unable to compute driving route.'
        );
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [routesLib, map, origin, destination, onRouteComputed, onRouteError, onRouteLoading]);

  return null;
}
