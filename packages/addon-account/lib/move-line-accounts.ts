// Pure port of _compute_account_id (account_move_line.py:725-796).
//
// The ORM parts stay with the caller: the SQL that resolves the previous
// payment-term account and the company fallback accounts, the product template
// account resolution and the fiscal position record. The account mapping
// itself is pkg-tax's mapAccount, not a new implementation.

import { mapAccount } from '@odoo/pkg-tax/fiscal-position';

import {
  firstTruthyId,
  isFalsyId,
  isInvoice,
  isPurchaseDocument,
  isSaleDocument,
} from './move-line-shared';

import type { FiscalPositionInput } from '@odoo/pkg-tax/fiscal-position';
import type { OpaqueId } from '@odoo/pkg-tax';

import type { MoveLineDisplayType } from './move-line';

const NO_ACCOUNT_DISPLAY_TYPES = new Set(['line_section', 'line_subsection', 'line_note']);

export interface MoveLineProductAccounts {
  readonly income: OpaqueId | null;
  readonly expense: OpaqueId | null;
  readonly stockValuation: OpaqueId | null;
}

export interface MoveLineAccountLine {
  readonly id: OpaqueId;
  readonly displayType: MoveLineDisplayType;
  readonly accountId: OpaqueId | null;
  /** Product lines: `line.product_id`. */
  readonly productId?: OpaqueId | null;
  /** Product lines: the template's `get_product_accounts(fiscal_pos)` result. */
  readonly productAccounts?: MoveLineProductAccounts | null;
  /** Product lines: `line._use_inventory_valuation()`. */
  readonly useInventoryValuation?: boolean;
}

export interface MoveLineAccountMove {
  readonly id: OpaqueId;
  readonly moveType: string;
  /** `move.fiscal_position_id`, read for `map_account`. */
  readonly fiscalPosition: Pick<FiscalPositionInput, 'id' | 'accountMap'> | null;
  readonly journalDefaultAccountId: OpaqueId | null;
  /** `move.commercial_partner_id.property_account_receivable_id` with the move's company. */
  readonly partnerReceivableAccountId: OpaqueId | null;
  readonly partnerPayableAccountId: OpaqueId | null;
  /** `move.company_id.partner_id.property_account_receivable_id`. */
  readonly companyPartnerReceivableAccountId: OpaqueId | null;
  readonly companyPartnerPayableAccountId: OpaqueId | null;
  /** The SQL `fallback` CTE: one active account per company and account type. */
  readonly companyReceivableAccountId: OpaqueId | null;
  readonly companyPayableAccountId: OpaqueId | null;
  /** `move.line_ids`, in their stored order. */
  readonly lines: readonly MoveLineAccountLine[];
  /**
   * `self`: the lines being computed. Odoo's SQL lookup of the previous
   * payment-term account excludes them. Defaults to every line.
   */
  readonly computedLineIds?: readonly OpaqueId[];
}

/**
 * _compute_account_id: the receivable/payable account of payment-term lines,
 * the income/expense (or stock valuation) account of product lines, and a
 * fallback to the previous same-type account or the journal default, always
 * mapped through the fiscal position. Returns the account of every line.
 *
 * The SQL that resolves the previous payment-term account and the company
 * fallback accounts is the caller's; its two results are the `previous...` and
 * `company...` inputs. `productAccounts` must already be resolved for the
 * line's company and fiscal position.
 */
export function computeMoveLineAccountIds(
  moves: readonly MoveLineAccountMove[],
): Map<OpaqueId, OpaqueId | null> {
  const result = new Map<OpaqueId, OpaqueId | null>();
  for (const move of moves) {
    const lines = move.lines.map((line) => ({ ...line }));
    const sale = isSaleDocument(move.moveType, true);
    const purchase = isPurchaseDocument(move.moveType, true);
    const invoice = isInvoice(move.moveType, true);

    // Payment-term lines.
    const computed = new Set(move.computedLineIds ?? lines.map((line) => line.id));
    for (const line of lines) {
      if (line.displayType !== 'payment_term') continue;
      const accountType = sale ? 'asset_receivable' : 'liability_payable';
      const previous =
        lines.find(
          (other) =>
            !computed.has(other.id) &&
            other.displayType === 'payment_term' &&
            !isFalsyId(other.accountId),
        )?.accountId ?? null;
      const accountId = firstTruthyId(
        previous,
        accountType === 'asset_receivable'
          ? move.partnerReceivableAccountId
          : move.partnerPayableAccountId,
        accountType === 'asset_receivable'
          ? move.companyPartnerReceivableAccountId
          : move.companyPartnerPayableAccountId,
        accountType === 'asset_receivable'
          ? move.companyReceivableAccountId
          : move.companyPayableAccountId,
      );
      line.accountId = mapAccount(move.fiscalPosition, accountId);
    }

    // Product lines of an invoice.
    for (const line of lines) {
      if (line.displayType !== 'product' || !invoice) continue;
      if (isFalsyId(line.productId) || !line.productAccounts) continue;
      if (sale) {
        line.accountId = firstTruthyId(line.productAccounts.income, line.accountId);
      } else if (purchase) {
        line.accountId = firstTruthyId(line.productAccounts.expense, line.accountId);
        if (line.productAccounts.stockValuation && line.useInventoryValuation) {
          line.accountId = line.productAccounts.stockValuation;
        }
      }
    }

    // Fallback for every line still without an account.
    for (const line of lines) {
      if (!isFalsyId(line.accountId) || NO_ACCOUNT_DISPLAY_TYPES.has(line.displayType)) continue;
      const previousTwo = lines
        .filter((other) => !isFalsyId(other.accountId) && other.displayType === line.displayType)
        .slice(-2)
        .map((other) => other.accountId as OpaqueId);
      const unique = [...new Set(previousTwo)];
      if (unique.length === 1 && lines.length > 2) line.accountId = unique[0]!;
      else line.accountId = mapAccount(move.fiscalPosition, move.journalDefaultAccountId);
    }

    for (const line of lines) result.set(line.id, line.accountId);
  }
  return result;
}
