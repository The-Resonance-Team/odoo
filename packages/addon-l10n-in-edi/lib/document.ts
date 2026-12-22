// Pure port of the e-invoice document decisions.
// Sources: odoo-old/addons/l10n_in_edi/models/account_move.py:679-683,
// 761-772 and odoo-old/addons/account/models/account_move.py:7397-7422
// (Odoo 20 @ 67611077d3ee).
import type { EdiState } from './types';

/**
 * `DocDtls.Typ` (account_move.py:681-683): a customer refund is 'CRN', a debit
 * note (has `debit_origin_id`) is 'DBN', everything else 'INV'.
 */
export function getDocumentType(input: {
  readonly moveType: string;
  readonly debitOriginId: number | null;
}): 'INV' | 'CRN' | 'DBN' {
  if (input.moveType === 'out_refund') return 'CRN';
  if (input.debitOriginId) return 'DBN';
  return 'INV';
}

/**
 * `_l10n_in_get_supply_type` (account_move.py:761-772): overseas and SEZ are
 * 'with payment of tax' variants when an IGST amount exists, otherwise the
 * 'without payment' variants; deemed export is 'DEXP' and the default 'B2B'.
 */
export function getSupplyType(gstTreatment: string | null, hasIgstAmount: boolean): string {
  if ((gstTreatment === 'overseas' || gstTreatment === 'special_economic_zone') && hasIgstAmount) {
    return gstTreatment === 'overseas' ? 'EXPWP' : 'SEZWP';
  }
  if (gstTreatment === 'deemed_export') return 'DEXP';
  if (gstTreatment === 'overseas') return 'EXPWOP';
  if (gstTreatment === 'special_economic_zone') return 'SEZWOP';
  return 'B2B';
}

/**
 * `account.move.is_sale_document` (account_move.py:7397-7401): out_invoice and
 * out_refund, plus out_receipt when receipts are included.
 */
export function isSaleDocument(input: {
  readonly moveType: string;
  readonly includeReceipts?: boolean;
}): boolean {
  const types = ['out_invoice', 'out_refund'];
  if (input.includeReceipts) types.push('out_receipt');
  return types.includes(input.moveType);
}

/**
 * `account.move.is_inbound` (account_move.py:7411-7415): out_invoice and
 * in_refund, plus out_receipt/in_receipt when receipts are included. The
 * e-invoice uses it for the sign of the payload amounts.
 */
export function isInboundMoveType(moveType: string, includeReceipts = true): boolean {
  const types = ['out_invoice', 'in_refund'];
  if (includeReceipts) types.push('out_receipt', 'in_receipt');
  return types.includes(moveType);
}

/**
 * Odoo compares `l10n_in_state_id == company_id.state_id` as recordsets:
 * two empty recordsets are equal, otherwise the (model, id) pair decides.
 * When a caller supplies no id the port falls back to the TIN and name.
 */
export function statesAreEqual(
  a: EdiState | null | undefined,
  b: EdiState | null | undefined,
): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  if (a.id !== undefined && b.id !== undefined) return a.id === b.id;
  return (a.tin ?? null) === (b.tin ?? null) && (a.name ?? null) === (b.name ?? null);
}
