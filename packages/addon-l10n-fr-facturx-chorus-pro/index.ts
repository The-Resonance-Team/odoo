// Public entry point: pure ports of Odoo 20 l10n_fr_facturx_chorus_pro
// behavior (the Chorus Pro extensions of the UBL BIS3 export: constraints,
// invoice header nodes and party identification/legal-entity nodes) plus the
// France/DOM-TOM country helper they read. Implementation lives in lib/ and
// is private (packages/README.md). The account.move reference fields, views,
// report, translations and the module-install alert are not ported;
// docs/diff/l10n-fr-facturx-chorus-pro.md maps every method to ported, gap or
// out of scope.

export { FRANCE_COUNTRY_CODES, getFranceCountryCodes, isFranceCountryCode } from './lib/france';

export type { AdditionalIdentifiers, ChorusProPartnerRef } from './lib/partner';

export type { ChorusProConstraintsInput } from './lib/chorus-pro-constraints';
export {
  CHORUS_PRO_CONSTRAINT_MESSAGES,
  chorusProExportInvoiceConstraints,
} from './lib/chorus-pro-constraints';

export type { ChorusProHeaderInput } from './lib/chorus-pro-header';
export { addChorusProInvoiceHeaderNodes } from './lib/chorus-pro-header';

export type { ChorusProPartyInput } from './lib/chorus-pro-party';
export {
  addChorusProPartyIdentificationNodes,
  addChorusProPartyLegalEntityNodes,
} from './lib/chorus-pro-party';
