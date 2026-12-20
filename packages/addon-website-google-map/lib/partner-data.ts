// Pure partner payload of the Odoo 20 website_google_map controller.
// Source: odoo-old/addons/website_google_map/controllers/main.py:51-66.

import { formatPythonFloat } from './python-values';

export interface GoogleMapPartnerInput {
  readonly id: number;
  readonly name?: string | null;
  // partner.display_name read with the context key show_address=True.
  readonly displayName: string;
  readonly partnerLatitude?: number | null;
  readonly partnerLongitude?: number | null;
}

export interface GoogleMapPartnerEntry {
  readonly id: number;
  readonly name: string | false;
  readonly address: string;
  readonly latitude: string | false;
  readonly longitude: string | false;
}

export interface GoogleMapPartnerData {
  readonly counter: number;
  readonly partners: GoogleMapPartnerEntry[];
}

export type PartnerUrlBase = '/partners/' | '/customers/';

// main.py:59: the address is the display name without its first line, since
// show_address appends the address after the name.
export function partnerAddressFromDisplayName(displayName: string): string {
  return displayName.split('\n').slice(1).join('\n');
}

// main.py:60-61: a truthy coordinate becomes str(float), a falsy one False,
// so a partner at exactly 0,0 is geocoded client-side.
function formatCoordinate(value: number | null | undefined): string | false {
  return value ? formatPythonFloat(value) : false;
}

// main.py:56-62: one map marker entry.
export function formatPartnerMapEntry(partner: GoogleMapPartnerInput): GoogleMapPartnerEntry {
  return {
    id: partner.id,
    name: partner.name ?? false,
    address: partnerAddressFromDisplayName(partner.displayName),
    latitude: formatCoordinate(partner.partnerLatitude),
    longitude: formatCoordinate(partner.partnerLongitude),
  };
}

// main.py:51-54: counter is len(partners), the number actually returned by the
// caller's search (the SQL limit is already applied).
export function buildPartnerMapData(
  partners: readonly GoogleMapPartnerInput[],
): GoogleMapPartnerData {
  return { counter: partners.length, partners: partners.map(formatPartnerMapEntry) };
}

// main.py:63-66: the click-through base URL; any partner_url containing
// 'customers' selects the customer route, everything else the partner one.
export function selectPartnerUrl(partnerUrl?: string | null): PartnerUrlBase {
  return (partnerUrl ?? '').includes('customers') ? '/customers/' : '/partners/';
}
