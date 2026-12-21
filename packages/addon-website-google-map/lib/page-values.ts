// Pure template values of the Odoo 20 website_google_map controller.
// Source: odoo-old/addons/website_google_map/controllers/main.py:68-73.

import type { GoogleMapPartnerData, PartnerUrlBase } from './partner-data';
import { selectPartnerUrl } from './partner-data';
import { dumpScriptSafe } from './scriptsafe';

export interface GoogleMapPageValuesInput {
  readonly partnerUrl?: string | null;
  readonly partnerData: GoogleMapPartnerData;
  readonly googleMapsApiKey?: string | null;
}

export interface GoogleMapPageValues {
  readonly partnerUrl: PartnerUrlBase;
  // scriptsafe.dumps(partner_data), embedded by the template at
  // views/google_map_templates.xml:14.
  readonly partnerData: string;
  readonly googleMapsApiKey: string | false;
}

// main.py:68-73: the values handed to the google_map template.
export function buildGoogleMapPageValues(input: GoogleMapPageValuesInput): GoogleMapPageValues {
  return {
    partnerUrl: selectPartnerUrl(input.partnerUrl),
    partnerData: dumpScriptSafe(input.partnerData),
    googleMapsApiKey: input.googleMapsApiKey || false,
  };
}
