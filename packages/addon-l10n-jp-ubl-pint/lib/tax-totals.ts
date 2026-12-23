// Pure ports of the JP PINT tax-total decisions of Odoo 20.
// Source: odoo-old/addons/l10n_jp_ubl_pint/models/account_edi_xml_pint_jp.py
//   _ubl_get_tax_subtotal_node        :31-45
//   _ubl_tax_totals_node_grouping_key :47-49
// and odoo-old/addons/account_edi_ubl_cii/models/account_edi_ubl.py
//   _ubl_get_tax_subtotal_node        :1483-1518 (the node the JP overlay patches)
//   _ubl_tax_totals_node_grouping_key :1550-1573 (the implementation JP delegates to)

import {
  ublDefaultTaxCategoryGroupingKey,
  type BaseLineRef,
  type TaxCategoryGroupingContext,
  type TaxCategoryGroupingKey,
  type TaxDataRef,
  type TaxTotalGroupingKey,
} from '@odoo/addon-account-edi-ubl-cii';

export interface TaxSubtotalNode {
  'cbc:Percent'?: { _text?: number | null } | null;
  [tag: string]: unknown;
}

export interface JpTaxSubtotalInput {
  /** vals['currency_id']: the document currency. */
  readonly documentCurrency: unknown;
  /** vals['company'].currency_id. */
  readonly companyCurrency: unknown;
  /** The tax_subtotal entry: its currency and percent. */
  readonly taxSubtotal: {
    readonly currency: unknown;
    readonly percent: number | null;
  };
}

/**
 * _ubl_get_tax_subtotal_node (account_edi_xml_pint_jp.py:31-45): after the
 * inherited builder, when the document is in a foreign currency and this
 * subtotal is the company-currency TaxTotal section, the subtotal's Percent
 * node is filled with the subtotal percent. The inherited PINT subtotal
 * construction (account_edi_ubl_pint.py:319-373) is not ported.
 */
export function applyJpTaxSubtotalPercent(
  node: TaxSubtotalNode,
  input: JpTaxSubtotalInput,
): TaxSubtotalNode {
  const { documentCurrency, companyCurrency, taxSubtotal } = input;
  if (documentCurrency === companyCurrency || taxSubtotal.currency !== companyCurrency) {
    return node;
  }
  return {
    ...node,
    'cbc:Percent': { ...(node['cbc:Percent'] ?? {}), _text: taxSubtotal.percent },
  };
}

export interface JpTaxSubtotalGroupingKey {
  readonly currency?: unknown;
  readonly isWithholding: boolean;
  readonly taxCategoryCode: TaxCategoryGroupingKey['taxCategoryCode'];
  readonly schemeId: TaxCategoryGroupingKey['schemeId'];
  readonly percent: number | null;
}

export interface JpTaxTotalsGroupingKeys {
  readonly taxCategoryKey: TaxCategoryGroupingKey | undefined;
  readonly taxSubtotalKey: JpTaxSubtotalGroupingKey | undefined;
  readonly taxTotalKey: TaxTotalGroupingKey | undefined;
}

/**
 * _ubl_tax_totals_node_grouping_key (account_edi_xml_pint_jp.py:47-49): JP
 * calls the plain account.edi.ubl implementation directly, bypassing the PINT
 * (account_edi_ubl_pint.py:375-393) and CEN-EN16931 (:108-121) overrides.
 * This is that base implementation (account_edi_ubl.py:1550-1573) built on
 * the already ported _ubl_default_tax_category_grouping_key; context.currency
 * is Odoo's currency argument.
 */
export function jpTaxTotalsNodeGroupingKey(
  baseLine: BaseLineRef,
  taxData: TaxDataRef | null | undefined,
  context: TaxCategoryGroupingContext,
): JpTaxTotalsGroupingKeys {
  const taxCategoryKey = ublDefaultTaxCategoryGroupingKey(baseLine, taxData, context);
  const taxSubtotalKey = taxCategoryKey
    ? {
        currency: taxCategoryKey.currency,
        isWithholding: taxCategoryKey.isWithholding,
        taxCategoryCode: taxCategoryKey.taxCategoryCode,
        schemeId: taxCategoryKey.schemeId,
        percent: taxCategoryKey.percent,
      }
    : undefined;
  const taxTotalKey = taxCategoryKey
    ? { isWithholding: taxCategoryKey.isWithholding, currency: context.currency }
    : undefined;
  return { taxCategoryKey, taxSubtotalKey, taxTotalKey };
}
