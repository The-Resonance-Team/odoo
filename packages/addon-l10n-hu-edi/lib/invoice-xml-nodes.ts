// Shared XML fragments of the NAV 3.0 invoice template of Odoo 20 l10n_hu_edi
// (odoo-old/addons/l10n_hu_edi/data/template_invoice.xml).

import { floatRepr } from '@odoo/pkg-tax';

import type { HuXmlParty, HuXmlTax } from './invoice-xml-types';
import {
  HU_MARGIN_SCHEME_TYPES,
  HU_VAT_EXEMPTION_TYPES,
  HU_VAT_OUT_OF_SCOPE_TYPES,
} from './tax-types';
import { vatNumberParts } from './vat';
import { compact, xmlElement, xmlText, type XmlElement } from './xml-builder';

/** nav_online_invoice_xml_3_0_simple_address. */
export function simpleAddressElement(party: HuXmlParty): XmlElement {
  return xmlElement(
    'base:simpleAddress',
    compact([
      xmlText('base:countryCode', party.countryCode),
      xmlText('base:postalCode', party.zip),
      xmlText('base:city', party.city),
      xmlText('base:additionalAddressDetail', party.street),
    ]),
  );
}

/** nav_online_invoice_xml_3_0_tax_number. */
export function taxNumberElements(vat: string | null | undefined): XmlElement[] {
  const parts = vatNumberParts(vat);
  if (!parts) return [];
  return compact([
    xmlText('base:taxpayerId', parts.taxpayerId),
    xmlText('base:vatCode', parts.vatCode),
    xmlText('base:countyCode', parts.countyCode),
  ]);
}

/** nav_online_invoice_xml_3_0_vat_rate. */
export function vatRateElements(tax: HuXmlTax | null | undefined, vatPercentage = 0): XmlElement[] {
  if (!tax) return [];
  const taxType = tax.taxType ?? '';
  return compact([
    taxType === 'VAT' ? xmlText('vatPercentage', floatRepr(vatPercentage, 4)) : null,
    HU_VAT_EXEMPTION_TYPES.includes(taxType)
      ? xmlElement(
          'vatExemption',
          compact([xmlText('case', taxType), xmlText('reason', tax.reason)]),
        )
      : null,
    HU_VAT_OUT_OF_SCOPE_TYPES.includes(taxType)
      ? xmlElement(
          'vatOutOfScope',
          compact([xmlText('case', taxType), xmlText('reason', tax.reason)]),
        )
      : null,
    taxType === 'DOMESTIC_REVERSE' ? xmlText('vatDomesticReverseCharge', 'true') : null,
    HU_MARGIN_SCHEME_TYPES.includes(taxType) ? xmlText('marginSchemeIndicator', taxType) : null,
    taxType === 'REFUNDABLE_VAT' || taxType === 'NONREFUNDABLE_VAT'
      ? xmlElement('vatAmountMismatch', [
          xmlElement('vatRate', compact([xmlText('vatPercentage', floatRepr(vatPercentage, 4))])),
        ])
      : null,
    taxType === 'NO_VAT' ? xmlText('noVatCharge', 'true') : null,
  ]);
}
