// Pure ZATCA tax category and exemption decisions.
// Source: odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py
//   TAX_EXEMPTION_CODES / TAX_ZERO_RATE_CODES :17-18
//   _get_tax_category_code                    :311-335
//   _get_tax_exemption_reason                 :337-370
// and odoo-old/addons/l10n_sa_edi/models/account_tax.py
//   EXEMPTION_REASON_CODES     :3-19
//   REQUIRED_EXEMPTION_CODES   :21
//   NO_EXEMPTION_REASON_CODES  :22
//   _compute_ubl_cii_requires_exemption_reason :31-34
//   _compute_l10n_sa_show_exemption_reason      :36-41
// Non-Saudi partners fall back to the ported UBL/CII logic of
// @odoo/addon-account-edi-ubl-cii (account_edi_common.py:306-408).

import {
  getTaxCategoryCode,
  getTaxExemptionReason,
  type PartnerTaxRef,
  type TaxCategoryCode,
  type TaxExemptionReason,
} from '@odoo/addon-account-edi-ubl-cii';

import type { PartnerRef, SaTaxGroupingKey, SaTaxRef } from './refs';
import { hasVat } from './tax-id';

/** TAX_EXEMPTION_CODES (zatca_ubl_mixin.py:17): exempted supplies (category E). */
export const TAX_EXEMPTION_CODES: ReadonlySet<string> = new Set([
  'VATEX-SA-29',
  'VATEX-SA-29-7',
  'VATEX-SA-30',
]);

/** TAX_ZERO_RATE_CODES (zatca_ubl_mixin.py:18): zero-rated supplies (category Z). */
export const TAX_ZERO_RATE_CODES: ReadonlySet<string> = new Set([
  'VATEX-SA-32',
  'VATEX-SA-33',
  'VATEX-SA-34-1',
  'VATEX-SA-34-2',
  'VATEX-SA-34-3',
  'VATEX-SA-34-4',
  'VATEX-SA-34-5',
  'VATEX-SA-35',
  'VATEX-SA-36',
  'VATEX-SA-EDU',
  'VATEX-SA-HEA',
]);

/**
 * EXEMPTION_REASON_CODES (account_tax.py:3-19): the Saudi VATEX selection,
 * code to English description, in source order.
 */
export const SA_EXEMPTION_REASON_CODES: Readonly<Record<string, string>> = {
  'VATEX-SA-29': 'VATEX-SA-29 Financial services mentioned in Article 29 of the VAT Regulations.',
  'VATEX-SA-29-7':
    'VATEX-SA-29-7 Life insurance services mentioned in Article 29 of the VAT Regulations.',
  'VATEX-SA-30':
    'VATEX-SA-30 Real estate transactions mentioned in Article 30 of the VAT Regulations.',
  'VATEX-SA-32': 'VATEX-SA-32 Export of goods.',
  'VATEX-SA-33': 'VATEX-SA-33 Export of Services.',
  'VATEX-SA-34-1': 'VATEX-SA-34-1 The international transport of Goods.',
  'VATEX-SA-34-2': 'VATEX-SA-34-2 The international transport of Passengers.',
  'VATEX-SA-34-3':
    'VATEX-SA-34-3 Services directly connected and incidental to a Supply of international passenger transport.',
  'VATEX-SA-34-4': 'VATEX-SA-34-4 Supply of a qualifying means of transport.',
  'VATEX-SA-34-5':
    'VATEX-SA-34-5 Any services relating to Goods or passenger transportation, as defined in article twenty five of these Regulations.',
  'VATEX-SA-35': 'VATEX-SA-35 Medicines and medical equipment.',
  'VATEX-SA-36': 'VATEX-SA-36 Qualifying metals.',
  'VATEX-SA-EDU': 'VATEX-SA-EDU Private education to citizen.',
  'VATEX-SA-HEA': 'VATEX-SA-HEA Private healthcare to citizen.',
  'VATEX-SA-OOS': 'VATEX-SA-OOS Not subject to VAT.',
};

/** Default code for a zero tax without an explicit exemption reason (zatca_ubl_mixin.py:350). */
export const DEFAULT_EXEMPTION_REASON_CODE = 'VATEX-SA-OOS';

/** REQUIRED_EXEMPTION_CODES (account_tax.py:21): note Z, and not AE. */
export const REQUIRED_EXEMPTION_CODES: ReadonlySet<string> = new Set([
  'AE',
  'E',
  'G',
  'O',
  'K',
  'Z',
]);

/** NO_EXEMPTION_REASON_CODES (account_tax.py:22). */
export const NO_EXEMPTION_REASON_CODES: ReadonlySet<string> = new Set(['Z', 'E']);

function partnerTaxRef(partner: PartnerRef): PartnerTaxRef {
  return {
    countryCode: partner.countryCode ?? null,
    zip: partner.zip ?? null,
    hasVat: hasVat(partner.vat),
  };
}

/**
 * _get_tax_category_code (zatca_ubl_mixin.py:311-335): for a Saudi supplier a
 * taxed line is S, exemption codes are E, zero-rate codes Z and everything
 * else is O; other suppliers use the UBL/CII logic.
 */
export function zatcaTaxCategoryCode(
  customer: PartnerRef,
  supplier: PartnerRef,
  tax: SaTaxRef | null,
): TaxCategoryCode {
  if (supplier.countryCode === 'SA') {
    if (tax && (tax.amount ?? 0) !== 0) {
      return 'S';
    }
    if (tax && TAX_EXEMPTION_CODES.has(tax.ublCiiTaxExemptionReasonCode ?? '')) {
      return 'E';
    }
    if (tax && TAX_ZERO_RATE_CODES.has(tax.ublCiiTaxExemptionReasonCode ?? '')) {
      return 'Z';
    }
    return 'O';
  }
  return getTaxCategoryCode(partnerTaxRef(customer), partnerTaxRef(supplier), tax);
}

/**
 * _get_tax_exemption_reason (zatca_ubl_mixin.py:337-370): a zero tax on a
 * Saudi invoice uses its code (default VATEX-SA-OOS) and the selection label
 * with the code prefix removed, or the tax's own reason for OOS; a taxed
 * Saudi line has none; other suppliers use the UBL/CII logic.
 */
export function zatcaTaxExemptionReason(
  customer: PartnerRef,
  supplier: PartnerRef,
  tax: SaTaxRef | null,
): TaxExemptionReason {
  if (supplier.countryCode !== 'SA') {
    return getTaxExemptionReason({
      customer: partnerTaxRef(customer),
      supplier: partnerTaxRef(supplier),
      tax,
    });
  }
  if (tax && (tax.amount ?? 0) === 0) {
    const code = tax.ublCiiTaxExemptionReasonCode || DEFAULT_EXEMPTION_REASON_CODE;
    const label = SA_EXEMPTION_REASON_CODES[code];
    let reason = label
      ? label.slice(label.indexOf(code) + code.length).trimStart()
      : 'Not subject to VAT';
    if (code === DEFAULT_EXEMPTION_REASON_CODE && tax.ublCiiTaxExemptionReason) {
      reason = tax.ublCiiTaxExemptionReason;
    }
    return { taxExemptionReasonCode: code, taxExemptionReason: reason };
  }
  return { taxExemptionReasonCode: null, taxExemptionReason: null };
}

export interface TaxCategoryNode {
  readonly code: string;
  readonly percent: number;
  readonly exemptionReasonCode: string | null;
  readonly exemptionReason: string | null;
}

/** The `cac:TaxCategory` content of a ZATCA grouping key (base UBL `_get_tax_category_node`). */
export function taxCategoryNode(groupingKey: SaTaxGroupingKey): TaxCategoryNode {
  return {
    code: groupingKey.taxCategoryCode,
    percent: groupingKey.amount,
    exemptionReasonCode: groupingKey.taxExemptionReasonCode,
    exemptionReason: groupingKey.taxExemptionReason,
  };
}

/**
 * _add_document_line_tax_category_nodes (zatca_ubl_mixin.py:211-219): one
 * ClassifiedTaxCategory per truthy grouping key.
 */
export function classifiedTaxCategories(
  groupingKeys: readonly (SaTaxGroupingKey | null)[],
): TaxCategoryNode[] {
  return groupingKeys
    .filter((groupingKey): groupingKey is SaTaxGroupingKey => groupingKey !== null)
    .map(taxCategoryNode);
}

/**
 * _compute_ubl_cii_requires_exemption_reason (account_tax.py:31-34): on a
 * Saudi company the tax category alone decides, through the ZATCA set.
 */
export function computeRequiresExemptionReasonForSa(
  categoryCode: string | null | undefined,
): boolean {
  return (
    categoryCode !== null &&
    categoryCode !== undefined &&
    REQUIRED_EXEMPTION_CODES.has(categoryCode)
  );
}

/**
 * _compute_l10n_sa_show_exemption_reason (account_tax.py:36-41): the reason is
 * hidden outside Saudi Arabia and for the Z and E categories.
 */
export function showExemptionReason(
  companyFiscalCountryCode: string | null | undefined,
  categoryCode: string | null | undefined,
): boolean {
  return (
    companyFiscalCountryCode !== 'SA' ||
    categoryCode === null ||
    categoryCode === undefined ||
    !NO_EXEMPTION_REASON_CODES.has(categoryCode)
  );
}
