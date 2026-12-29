// Pure pos.preset self-order fields, decisions and address formatting.
// Sources: odoo-old/addons/pos_self_order/models/pos_preset.py;
// static/src/app/models/pos_preset.js; static/src/app/models/pos_config.js (serviceAtTable).
// ORM default_get writes, company fallback queries and res.config values stay with the caller.

import { SelfOrderValidationError } from './errors';

export const ADDRESS_FIELDS = [
  'delivery_from_street',
  'delivery_from_zip',
  'delivery_from_city',
  'delivery_from_state_id',
  'delivery_from_country_id',
] as const;
export const IMPERIAL_COUNTRY_CODES: ReadonlySet<string> = new Set(['US', 'GB', 'MM', 'LR']);

/** `_get_delivery_from_address_parts` (:71-79) and its compute (:81-84). */
export function deliveryFromAddressParts(input: {
  readonly presetStreet?: string | null;
  readonly presetCity?: string | null;
  readonly presetZip?: string | null;
  readonly presetStateName?: string | null;
  readonly presetCountryName?: string | null;
  readonly companyStreet?: string | null;
  readonly companyCity?: string | null;
  readonly companyZip?: string | null;
  readonly companyStateName?: string | null;
  readonly companyCountryName?: string | null;
}): string[] {
  const values = [
    input.presetStreet || input.companyStreet,
    input.presetZip || input.companyZip,
    input.presetCity || input.companyCity,
    input.presetStateName || input.companyStateName,
    input.presetCountryName || input.companyCountryName,
  ];
  return values.filter((part): part is string => Boolean(part));
}

export function computeDeliveryFromAddress(
  input: Parameters<typeof deliveryFromAddressParts>[0],
): string {
  return deliveryFromAddressParts(input).join(', ');
}

/** Distance unit default (:43-47). */
export function defaultDeliveryDistanceUnit(countryCode: string | null | undefined): 'km' | 'mi' {
  return countryCode && IMPERIAL_COUNTRY_CODES.has(countryCode) ? 'mi' : 'km';
}

export interface PresetAddressValues {
  readonly delivery_from_street?: string;
  readonly delivery_from_zip?: string;
  readonly delivery_from_city?: string;
  readonly delivery_from_state_id?: number | false;
  readonly delivery_from_country_id?: number | false;
  readonly delivery_from_latitude?: number;
  readonly delivery_from_longitude?: number;
}

export interface CompanyAddressValues {
  readonly street?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly stateId?: number | false;
  readonly countryId?: number | false;
  readonly stateName?: string | null;
  readonly countryName?: string | null;
}

export interface GeoAddressInput {
  readonly street: string;
  readonly zip: string;
  readonly city: string;
  readonly state: string;
  readonly country: string;
}

/** `default_get` address branch (:87-124). */
export function planPresetAddressDefaults(input: {
  readonly requestedFields: readonly string[];
  readonly existing?: PresetAddressValues | null;
  readonly company: CompanyAddressValues;
  readonly geoFind: (
    address: GeoAddressInput,
    forceCountry: string,
  ) => readonly [number, number] | null;
}): Record<string, unknown> {
  const defaults: Record<string, unknown> = {};
  const addressRequested = ADDRESS_FIELDS.some((field) => input.requestedFields.includes(field));
  if (!addressRequested) return defaults;
  if (input.existing) {
    for (const field of [
      ...ADDRESS_FIELDS,
      'delivery_from_latitude',
      'delivery_from_longitude',
    ] as const) {
      if (input.requestedFields.includes(field)) {
        const value = input.existing[field as keyof PresetAddressValues];
        if (value !== undefined) defaults[field] = value;
      }
    }
    return defaults;
  }
  const company = input.company;
  if (!company.street) return defaults;
  let result: readonly [number, number] | null;
  try {
    result = input.geoFind(
      {
        street: company.street,
        zip: company.zip || '',
        city: company.city || '',
        state: company.stateName || '',
        country: company.countryName || '',
      },
      company.countryName || '',
    );
  } catch {
    return defaults;
  }
  if (result === null) return defaults;
  defaults.delivery_from_street = company.street;
  defaults.delivery_from_city = company.city || '';
  defaults.delivery_from_zip = company.zip || '';
  defaults.delivery_from_country_id = company.countryId || false;
  defaults.delivery_from_state_id = company.stateId || false;
  defaults.delivery_from_latitude = result[0];
  defaults.delivery_from_longitude = result[1];
  return defaults;
}

/** `_geo_localize_delivery_address` (:141-164). */
export function localizePresetDeliveryAddress(input: {
  readonly hasAddress: boolean;
  readonly hasAnyAddressField: boolean;
  readonly geoFind: () => readonly [number, number] | null;
}):
  | { readonly action: 'reset'; readonly latitude: 0; readonly longitude: 0 }
  | { readonly action: 'unchanged' }
  | { readonly action: 'set'; readonly latitude: number; readonly longitude: number } {
  if (!input.hasAddress || !input.hasAnyAddressField) {
    return { action: 'reset', latitude: 0, longitude: 0 };
  }
  let result: readonly [number, number] | null;
  try {
    result = input.geoFind();
  } catch {
    return { action: 'unchanged' };
  }
  if (result === null) {
    throw new SelfOrderValidationError(
      'The delivery address could not be geolocated. Please check the address. If the address is valid, your geolocation service may be unavailable or unable to resolve it',
    );
  }
  return { action: 'set', latitude: result[0], longitude: result[1] };
}

/** `_can_return_content` image branch (:184-187). */
export function canReturnPresetImageContent(fieldName: string | null | undefined): boolean {
  return fieldName === 'image_128' || fieldName === 'image_512';
}

/** JS pos_preset `needsEmail` / `needsPhone`. */
export function presetNeedsEmail(mailTemplateId: number | false | null | undefined): boolean {
  return Boolean(mailTemplateId);
}
export function presetNeedsPhone(): boolean {
  return false;
}

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function parseIsoDate(isoDate: string): readonly [number, number, number] {
  const [year, month, day] = isoDate.split('-').map(Number);
  return [year!, month!, day!];
}

function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** `slotPrefix` (pos_preset.js:13-23), including the "Tommorrow" label. */
export function presetSlotPrefix(dateIso: string, todayIso: string): string {
  if (dateIso === todayIso) return 'Today';
  const [year, month, day] = parseIsoDate(todayIso);
  const tomorrow = new Date(Date.UTC(year, month - 1, day + 1));
  const tomorrowIso = formatIsoDate(
    tomorrow.getUTCFullYear(),
    tomorrow.getUTCMonth() + 1,
    tomorrow.getUTCDate(),
  );
  if (dateIso === tomorrowIso) return 'Tommorrow';
  return '';
}

/** `formatDate` (pos_preset.js:24-32): Today/Tommorrow prefix and "MMM d" date. */
export function formatPresetDate(dateIso: string, todayIso: string): string {
  const [, month, day] = parseIsoDate(dateIso);
  const formatted = `${MONTHS_SHORT[month - 1]} ${day}`;
  const prefix = presetSlotPrefix(dateIso, todayIso);
  return prefix ? `${prefix} (${formatted})` : formatted;
}

/** JS pos_config `serviceAtTable` (pos_config.js:11-17). */
export function serviceAtTable(serviceMode: string): boolean {
  return serviceMode === 'table' || serviceMode === 'dynamic_qr';
}

/** JS config `displayBigTrackingNumber` (pos_config.js:6-8). */
export function displayBigTrackingNumber(): boolean {
  return true;
}

/** JS RestaurantFloor \`sortedTable\` (restaurant_floor.js:8-10). */
export function sortRestaurantTables<T extends { readonly tableNumber: number | string }>(
  tables: readonly T[],
): T[] {
  return [...tables].sort((a, b) => Number(a.tableNumber) - Number(b.tableNumber));
}
