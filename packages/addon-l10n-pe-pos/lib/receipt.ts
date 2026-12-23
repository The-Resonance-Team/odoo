/**
 * POS receipt decisions from
 * l10n_pe_pos/receipt/pos_order_receipt.py:8-16.
 */

/** The identifier values `_get_preferred_legal_entity_identifier_vals` returns. */
export interface ReceiptIdentifierVals {
  readonly value?: string | false | null;
  readonly label?: string | false | null;
}

/** One generated POS receipt payload; only the two touched branches are typed. */
export interface PosReceiptData {
  readonly partner: Readonly<Record<string, unknown>>;
  readonly extra_data: Readonly<Record<string, unknown>>;
  readonly [key: string]: unknown;
}

/** The order/company facts the Odoo guard reads. */
export interface ReceiptContext {
  /** `company_id.account_fiscal_country_id.code`. */
  readonly fiscalCountryCode: string | null | undefined;
  /** `partner_id` is set on the order. */
  readonly hasPartner: boolean;
}

/**
 * `order_receipt_generate_data` (pos_order_receipt.py:8-16): for a Peruvian
 * fiscal company with a partner, the preferred legal-entity identifier
 * replaces the receipt VAT and its label is added to the extra data.
 *
 * Odoo calls `_get_preferred_legal_entity_identifier_vals` itself; that base
 * helper is not ported here (docs/diff/base-partner.md records it as a gap),
 * so the caller passes its result. The data is returned as a new object
 * instead of being mutated, and unchanged when the guard or the value fails.
 */
export function applyReceiptIdentifier(
  data: PosReceiptData,
  context: ReceiptContext,
  identifierVals: ReceiptIdentifierVals | null | undefined,
): PosReceiptData {
  if (context.fiscalCountryCode !== 'PE' || !context.hasPartner) {
    return data;
  }
  const value = identifierVals?.value;
  if (!value) {
    return data;
  }
  const next: PosReceiptData = {
    ...data,
    partner: { ...data.partner, vat: value },
  };
  const label = identifierVals?.label;
  if (label) {
    return { ...next, extra_data: { ...data.extra_data, partner_vat_label: String(label) } };
  }
  return next;
}
