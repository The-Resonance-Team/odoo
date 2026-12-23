/**
 * Public Poland FA(3) JST (local government unit) entry point.
 *
 * Ports the pure behavior of Odoo 20's l10n_pl_edi_jst: the JST-specific
 * buyer/subordinate values of _l10n_pl_edi_get_xml_values, the JST flag and the
 * Podmiot3 block of the FA(3) template, with the VAT and address helpers they
 * read. Implementation stays private under lib/; the res.partner field, the
 * views, QWeb rendering and the parent addon values are out of scope
 * (docs/diff/l10n-pl-edi-jst.md).
 */
export { displayJstAddress } from './lib/partner';
export type { JstPartner } from './lib/partner';
export { vatCountryCode, vatNumber } from './lib/vat';
export { buildJstPodmiot3, buildJstXmlValues, jstFlag } from './lib/jst';
export type {
  JstPodmiot3,
  JstPodmiot3Address,
  JstPodmiot3Contact,
  JstXmlValues,
  JstXmlValuesInput,
} from './lib/jst';
