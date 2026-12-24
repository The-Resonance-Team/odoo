// Pure delivery-address checks from pos_self_order.controllers.orders:
// haversine distance, mile conversion and the partner delivery availability error.
// Geolocation itself (partner.geo_localize) stays with the caller.
// Sources: odoo-old/addons/pos_self_order/controllers/orders.py:15-25,205-226.

export const EARTH_RADIUS_KM = 6371;
export const MILES_TO_KM = 1.60934;

/** `_haversine_distance` (:15-25). */
export function haversineDistanceKm(
  lat1: number,
  long1: number,
  lat2: number,
  long2: number,
): number {
  const radians = (degrees: number): number => (degrees * Math.PI) / 180;
  const dlat = radians(lat2 - lat1);
  const dlong = radians(long2 - long1);
  const arcsin =
    Math.sin(dlat / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dlong / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(arcsin), Math.sqrt(1 - arcsin));
}

export function deliveryMaxDistanceKm(maxDistance: number, unit: 'km' | 'mi'): number {
  return unit === 'mi' ? maxDistance * MILES_TO_KM : maxDistance;
}

export interface DeliveryAddressError {
  readonly type: 'address' | 'delivery';
  readonly message: string;
}

export const DELIVERY_ADDRESS_MESSAGES = {
  address: "We couldn't locate this address. Please enter a complete address with a street number.",
  delivery:
    "Delivery isn't available for this address. You can still place your order using another method.",
} as const;

/** `_check_delivery_address_for_partner` (:205-226). */
export function checkDeliveryAddressForPartner(input: {
  readonly partnerLatitude: number;
  readonly partnerLongitude: number;
  readonly presetDeliveryFromAddress: string | false | null;
  readonly presetLatitude: number;
  readonly presetLongitude: number;
  readonly presetMaxDistanceKm: number;
  readonly presetDistanceUnit: 'km' | 'mi';
}): DeliveryAddressError | null {
  if (!input.partnerLatitude && !input.partnerLongitude) {
    return { type: 'address', message: DELIVERY_ADDRESS_MESSAGES.address };
  }
  if (!input.presetDeliveryFromAddress) return null;
  const distanceKm = haversineDistanceKm(
    input.partnerLatitude,
    input.partnerLongitude,
    input.presetLatitude,
    input.presetLongitude,
  );
  const maxKm = deliveryMaxDistanceKm(input.presetMaxDistanceKm, input.presetDistanceUnit);
  if (maxKm && distanceKm > maxKm) {
    return { type: 'delivery', message: DELIVERY_ADDRESS_MESSAGES.delivery };
  }
  return null;
}
