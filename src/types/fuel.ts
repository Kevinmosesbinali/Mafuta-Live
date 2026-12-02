export type FuelType = 'petrol' | 'diesel' | 'paraffin' | 'lpg';

export type StockStatus = 'available' | 'low' | 'out' | 'unknown';

export type QueueLevel = 'none' | 'short' | 'medium' | 'long' | 'closed';

export type CurrencyCode = 'MWK' | 'KES' | 'TZS' | 'UGX' | 'USD';

export interface FuelOffering {
  status: StockStatus;
  pricePerLitre?: number;
}

export interface StationFuelReport {
  id: string;
  placeId: string;
  areaLabel?: string;
  fuels: Record<FuelType, FuelOffering>;
  queue: QueueLevel;
  currency: CurrencyCode;
  note: string;
  reporterName: string;
  createdAt: string;
  confirmations: number;
}

export interface StationSummary {
  placeId: string;
  latestReport: StationFuelReport | null;
  historyCount: number;
}

export interface GoogleStationPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: {
    lat: number;
    lng: number;
  };
  businessStatus?: string;
  googleMapsURI?: string;
  distanceMeters?: number;
}

export interface RegionPreset {
  id: string;
  label: string;
  country: string;
  regionCode: string;
  currency: CurrencyCode;
  center: {
    lat: number;
    lng: number;
  };
  defaultZoom: number;
}
