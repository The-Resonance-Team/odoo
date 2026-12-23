import { isBhCompany } from './pos-data';

/**
 * Receipt conditions l10n_bh_pos adds to the POS receipt data. The keys are
 * the QWeb condition names, kept in snake case for template parity.
 */
export interface BhReceiptConditions {
  /** Present only for a Bahrain company. */
  code_bh?: true;
  /** Whether the order's commercial partner has a VAT number. */
  l10n_bh_partner_has_vat?: boolean;
}

/** Company and partner values the receipt conditions read. */
export interface BhReceiptInput {
  companyCountryCode: string | null | undefined;
  commercialPartnerVat: string | null | undefined;
}

/**
 * Conditions added by `pos.order.receipt.order_receipt_generate_data`.
 *
 * Ports odoo-old/addons/l10n_bh_pos/receipt/pos_order_receipt.py:7-12 and its
 * JS mirror
 * odoo-old/addons/l10n_bh_pos/static/src/overrides/utils/printer/generate_printer_data.js:8-17.
 * For a Bahrain company Odoo sets `code_bh` to true and
 * `l10n_bh_partner_has_vat` to the truthiness of the commercial partner's VAT
 * number; for any other company it adds nothing (the returned object is
 * empty, like Odoo leaving the super() conditions untouched). The JS uses
 * optional chaining on the partner and its commercial partner, so a missing
 * partner or VAT is false, which is also what `bool(False)` gives in Python.
 */
export function bhReceiptConditions(input: BhReceiptInput): BhReceiptConditions {
  if (!isBhCompany(input.companyCountryCode)) {
    return {};
  }
  return {
    code_bh: true,
    l10n_bh_partner_has_vat: Boolean(input.commercialPartnerVat),
  };
}

/** Values the Bahrain header template reads for its two title flags. */
export interface BhReceiptTitleInput {
  conditions: BhReceiptConditions;
  companyVat: string | null | undefined;
  orderState: string | null | undefined;
}

/** Title flags rendered by the receipt header. */
export interface BhReceiptTitleFlags {
  showTitle: boolean;
  showSimplifiedTitle: boolean;
}

/**
 * Title flags the Bahrain header template leaves for the receipt.
 *
 * Ports the inherited `l10n_bh_pos.pos_order_receipt_header` template
 * (odoo-old/addons/l10n_bh_pos/receipt/pos_order_receipt.xml:5-12). In QWeb a
 * `t-set` only runs when its `t-if` holds; otherwise the previous value is
 * kept. The `l10n_gcc_pos` template this addon depends on sets both flags to
 * false when its cashier block renders
 * (odoo-old/addons/l10n_gcc_pos/receipt/pos_order_receipt.xml:18-19), and they
 * are undefined (equally falsy in QWeb) otherwise. Both flags are therefore
 * false unless the company is Bahraini and has a VAT number. Then
 * `showTitle` is `order['state'] != 'draft'` (true for a missing state, like
 * Python's `None != 'draft'`) and `showSimplifiedTitle` is the negation of
 * `l10n_bh_partner_has_vat`.
 */
export function bhReceiptTitleFlags(input: BhReceiptTitleInput): BhReceiptTitleFlags {
  const bahrainWithVat = Boolean(input.conditions.code_bh && input.companyVat);
  if (!bahrainWithVat) {
    return { showTitle: false, showSimplifiedTitle: false };
  }
  return {
    showTitle: input.orderState !== 'draft',
    showSimplifiedTitle: !input.conditions.l10n_bh_partner_has_vat,
  };
}
