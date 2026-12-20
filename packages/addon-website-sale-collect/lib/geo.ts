// Haversine distance between two partners (website_sale_collect/utils.py:58-76).

/** A partner's geolocated position, in degrees. */
export interface GeoPoint {
  readonly latitude: number;
  readonly longitude: number;
}

/** Earth radius in kilometers, as used by Odoo (utils.py:68). */
const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/**
 * `calculate_partner_distance` (utils.py:58-76): Haversine distance in
 * kilometers. See https://en.wikipedia.org/wiki/Haversine_formula.
 */
export function calculatePartnerDistance(from: GeoPoint, to: GeoPoint): number {
  const deltaLatitude = toRadians(to.latitude - from.latitude);
  const deltaLongitude = toRadians(to.longitude - from.longitude);
  const arcsin =
    Math.sin(deltaLatitude / 2) * Math.sin(deltaLatitude / 2) +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      (Math.sin(deltaLongitude / 2) * Math.sin(deltaLongitude / 2));
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(arcsin), Math.sqrt(1 - arcsin));
}
