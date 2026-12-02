import { CURRENCY_SYMBOL } from '../constants/regions';
import type {
  CurrencyCode,
  FuelType,
  StationFuelReport,
  StockStatus,
} from '../types/fuel';

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const c =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(c), Math.sqrt(1 - c));
}

export function formatDistance(meters?: number): string {
  if (meters === undefined || !Number.isFinite(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatPrice(price?: number, currency: CurrencyCode = 'MWK'): string {
  if (price === undefined || !Number.isFinite(price) || price <= 0) return '—';
  const symbol = CURRENCY_SYMBOL[currency] || currency;
  return `${symbol} ${price.toLocaleString(undefined, {
    maximumFractionDigits: 2,
  })}`;
}

export function getOverallStationStatus(
  report: StationFuelReport | null,
  activeFuelFilter: FuelType | 'all'
): StockStatus {
  if (!report) return 'unknown';

  if (activeFuelFilter !== 'all') {
    return report.fuels[activeFuelFilter]?.status ?? 'unknown';
  }

  const statuses = (Object.values(report.fuels) as { status: StockStatus }[]).map(
    (f) => f.status
  );
  if (statuses.includes('available')) return 'available';
  if (statuses.includes('low')) return 'low';
  if (statuses.includes('out')) return 'out';
  return 'unknown';
}

export function getPrimaryPrice(
  report: StationFuelReport | null,
  activeFuelFilter: FuelType | 'all'
): { price?: number; fuelLabel?: string; currency: CurrencyCode } {
  if (!report) return { currency: 'MWK' };
  if (activeFuelFilter !== 'all') {
    return {
      price: report.fuels[activeFuelFilter]?.pricePerLitre,
      fuelLabel: activeFuelFilter === 'petrol' ? 'P' : activeFuelFilter === 'diesel' ? 'D' : undefined,
      currency: report.currency,
    };
  }
  if (report.fuels.petrol?.pricePerLitre) {
    return { price: report.fuels.petrol.pricePerLitre, fuelLabel: 'P', currency: report.currency };
  }
  if (report.fuels.diesel?.pricePerLitre) {
    return { price: report.fuels.diesel.pricePerLitre, fuelLabel: 'D', currency: report.currency };
  }
  return { currency: report.currency };
}
