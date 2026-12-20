// Public entry point: pure ports of Odoo 20 website_google_map behavior.
// Source: odoo-old/addons/website_google_map/controllers/main.py and the
// scriptsafe JSON embedding from odoo/tools/json.py. Implementation lives in
// lib/ and is private (packages/README.md). The HTTP controller, ORM search,
// QWeb template, Google Maps API calls and the frontend JS are not ported;
// docs/diff/website-google-map.md maps every method to ported, gap or out of
// scope.

export type {
  GoogleMapDomain,
  GoogleMapDomainLeaf,
  PartnerMapDomainParams,
} from './lib/request-params';
export {
  buildPartnerMapDomain,
  getGmapDomains,
  parsePartnerIds,
  resolvePartnerLimit,
} from './lib/request-params';

export type {
  GoogleMapPartnerData,
  GoogleMapPartnerEntry,
  GoogleMapPartnerInput,
  PartnerUrlBase,
} from './lib/partner-data';
export {
  buildPartnerMapData,
  formatPartnerMapEntry,
  partnerAddressFromDisplayName,
  selectPartnerUrl,
} from './lib/partner-data';

export { dumpScriptSafe } from './lib/scriptsafe';

export type { GoogleMapPageValues, GoogleMapPageValuesInput } from './lib/page-values';
export { buildGoogleMapPageValues } from './lib/page-values';
