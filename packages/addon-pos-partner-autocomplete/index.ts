// Public entry point: pure decisions ported from Odoo 20
// `pos_partner_autocomplete` (link addon between partner_autocomplete and
// point_of_sale). Implementation lives in lib/ and is private
// (packages/README.md). The OWL frontend asset bundle and Odoo module
// installation/runtime are not ported; docs/diff/pos_partner_autocomplete.md
// records the mapping and gaps.

export type {
  PosAssetBundlePatch,
  PosPartnerAutocompleteDependency,
  PosPartnerAutocompleteModule,
} from './lib/pos-partner-autocomplete';
export {
  POS_PARTNER_AUTOCOMPLETE_ASSET_PATCHES,
  POS_PARTNER_AUTOCOMPLETE_DEPENDS,
  POS_PARTNER_AUTOCOMPLETE_MODULE,
  isAutoInstallable,
} from './lib/pos-partner-autocomplete';
