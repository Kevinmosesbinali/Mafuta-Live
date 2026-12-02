import type { CurrencyCode, FuelType, QueueLevel, RegionPreset, StockStatus } from '../types/fuel';

export const REGION_PRESETS: RegionPreset[] = [
  {
    id: 'lilongwe',
    label: 'Lilongwe',
    country: 'Malawi',
    regionCode: 'MW',
    currency: 'MWK',
    center: { lat: -13.9626, lng: 33.7741 },
    defaultZoom: 13,
  },
  {
    id: 'blantyre',
    label: 'Blantyre',
    country: 'Malawi',
    regionCode: 'MW',
    currency: 'MWK',
    center: { lat: -15.7861, lng: 35.0058 },
    defaultZoom: 13,
  },
  {
    id: 'nairobi',
    label: 'Nairobi',
    country: 'Kenya',
    regionCode: 'KE',
    currency: 'KES',
    center: { lat: -1.2921, lng: 36.8219 },
    defaultZoom: 13,
  },
  {
    id: 'dar-es-salaam',
    label: 'Dar es Salaam',
    country: 'Tanzania',
    regionCode: 'TZ',
    currency: 'TZS',
    center: { lat: -6.7924, lng: 39.2083 },
    defaultZoom: 13,
  },
  {
    id: 'kampala',
    label: 'Kampala',
    country: 'Uganda',
    regionCode: 'UG',
    currency: 'UGX',
    center: { lat: 0.3476, lng: 32.5825 },
    defaultZoom: 13,
  },
];

export const FUEL_LABELS: Record<FuelType, string> = {
  petrol: 'Petrol',
  diesel: 'Diesel',
  paraffin: 'Paraffin',
  lpg: 'LPG Gas',
};

export const STOCK_META: Record<
  StockStatus,
  {
    label: string;
    shortLabel: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    pinBg: string;
    pinBorder: string;
  }
> = {
  available: {
    label: 'In Stock',
    shortLabel: 'In Stock',
    textClass: 'text-emerald-700',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
    pinBg: '#059669',
    pinBorder: '#065f46',
  },
  low: {
    label: 'Low Stock',
    shortLabel: 'Low',
    textClass: 'text-amber-700',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    pinBg: '#d97706',
    pinBorder: '#92400e',
  },
  out: {
    label: 'Out of Stock',
    shortLabel: 'Dry',
    textClass: 'text-red-700',
    bgClass: 'bg-red-50',
    borderClass: 'border-red-200',
    pinBg: '#dc2626',
    pinBorder: '#991b1b',
  },
  unknown: {
    label: 'Unreported',
    shortLabel: 'Unverified',
    textClass: 'text-slate-600',
    bgClass: 'bg-slate-100',
    borderClass: 'border-slate-200',
    pinBg: '#334155',
    pinBorder: '#0f172a',
  },
};

export const QUEUE_META: Record<QueueLevel, { label: string; waitHint: string; textClass: string }> = {
  none: { label: 'No queue', waitHint: '< 5 min', textClass: 'text-emerald-700' },
  short: { label: 'Short queue', waitHint: '5–15 min', textClass: 'text-emerald-700' },
  medium: { label: 'Moderate queue', waitHint: '15–35 min', textClass: 'text-amber-700' },
  long: { label: 'Long queue', waitHint: '35+ min', textClass: 'text-red-700' },
  closed: { label: 'Station closed', waitHint: 'Closed', textClass: 'text-slate-500' },
};

export const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  MWK: 'MK',
  KES: 'KSh',
  TZS: 'TSh',
  UGX: 'USh',
  USD: '$',
};
