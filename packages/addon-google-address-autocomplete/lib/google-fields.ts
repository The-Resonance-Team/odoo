// Google Places address-component field vocabulary.
// Source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// FIELDS_MAPPING :23-33, FIELDS_PRIORITY :35-37.

/** Google component type -> the standard address fields it may fill. */
export const FIELDS_MAPPING: Readonly<Record<string, readonly string[]>> = {
  country: ['country'],
  street_number: ['number'],
  locality: ['city'], // If locality exists, use it instead of the more general administrative area
  postal_town: ['city'], // Used instead of locality in some countries
  route: ['street'],
  sublocality_level_1: ['street2'],
  postal_code: ['zip'],
  administrative_area_level_1: ['state', 'city'],
  administrative_area_level_2: ['state', 'city'],
};

/**
 * If a Google component type may correspond to several standard fields, the
 * first occurrence in FIELDS_PRIORITY wins (google_address_autocomplete.py:35-37,
 * applied by the sort at :174-175).
 */
export const FIELDS_PRIORITY: readonly string[] = [
  'country',
  'street_number',
  'locality',
  'postal_town',
  'route',
  'postal_code',
  'administrative_area_level_1',
  'administrative_area_level_2',
];

/** Priority of a type outside FIELDS_PRIORITY: the sort key's fallback (:175). */
export const UNKNOWN_FIELD_PRIORITY = 100;

/** The standard fields a Google component type may fill; [] when unknown (:48). */
export function getStandardFields(googleType: string): readonly string[] {
  return FIELDS_MAPPING[googleType] ?? [];
}

/**
 * Keep only the first known type from a Google component's type list
 * (:169-172). Odoo's `next(filter(FIELDS_MAPPING.get, types), types[0])`
 * evaluates `types[0]` eagerly, so an empty list raises there too.
 */
export function pickAddressComponentType(types: readonly string[]): string {
  if (types.length === 0) {
    throw new RangeError('Google address component without types');
  }
  return types.find((type) => FIELDS_MAPPING[type] !== undefined) ?? types[0];
}

/** Sort key of one component type (:175): its index, or 100 when unknown. */
export function addressComponentPriority(googleType: string): number {
  const index = FIELDS_PRIORITY.indexOf(googleType);
  return index === -1 ? UNKNOWN_FIELD_PRIORITY : index;
}

/**
 * Sort components by their priority (:174-175). Both Python's sort and
 * JavaScript's Array.prototype.sort are stable, so equal priorities keep
 * their response order.
 */
export function sortAddressComponents<T extends { readonly type: string }>(
  components: readonly T[],
): T[] {
  return [...components].sort(
    (left, right) => addressComponentPriority(left.type) - addressComponentPriority(right.type),
  );
}
