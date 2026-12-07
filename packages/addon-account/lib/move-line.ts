// Pure ports of the account.move.line currency and name computes (Wave 2 line slice).
// Sources: odoo-old/addons/account/models/account_move_line.py
//   _compute_currency_id :643-651
//   _compute_name        :653-713
//
// The ORM parts stay with the caller: recordsets, sudo, the language context of
// product names and stored-origin identity. The account, balance and
// amount-currency computes live in move-line-accounts.ts and move-line-amounts.ts.
// Ids are OpaqueId (number | string) like pkg-tax: pkg-db returns bigint, which a
// caller passes exactly as its decimal string. One call must use one
// representation consistently; ids are only compared with strict equality.

import { firstTruthyId, isFalsyId } from './move-line-shared';

import type { OpaqueId } from '@odoo/pkg-tax';

/** `account.move.line.display_type`; addons add their own values. */
export type MoveLineDisplayType =
  | 'product'
  | 'cogs'
  | 'tax'
  | 'payment_term'
  | 'rounding'
  | 'epd'
  | 'discount'
  | 'line_section'
  | 'line_subsection'
  | 'line_note'
  | 'non_deductible_product'
  | 'non_deductible_product_total'
  | 'non_deductible_tax'
  | (string & {});

const NO_NAME_DISPLAY_TYPES = new Set(['line_section', 'line_subsection', 'line_note']);
const DATE_MAX = '9999-12-31';

// ---------------------------------------------------------------------------
// _compute_currency_id (account_move_line.py:643-651)
// ---------------------------------------------------------------------------

export interface MoveLineCurrencyInput {
  readonly displayType: MoveLineDisplayType;
  /** `line.currency_id` before the compute. */
  readonly currencyId: OpaqueId | null;
  /** `line.company_currency_id` (company_id.currency_id). */
  readonly companyCurrencyId: OpaqueId;
  /** `line.move_id.currency_id`. */
  readonly moveCurrencyId: OpaqueId;
  /** `line.move_id.is_invoice(include_receipts=True)`. */
  readonly moveIsInvoice: boolean;
}

/**
 * _compute_currency_id: a cogs line uses the company currency, an invoice line
 * the move currency, anything else its own currency or the company's.
 */
export function computeMoveLineCurrencyId(input: MoveLineCurrencyInput): OpaqueId {
  if (input.displayType === 'cogs') return input.companyCurrencyId;
  if (input.moveIsInvoice) return input.moveCurrencyId;
  return firstTruthyId(input.currencyId, input.companyCurrencyId) ?? input.companyCurrencyId;
}

// ---------------------------------------------------------------------------
// _compute_name (account_move_line.py:653-713)
// ---------------------------------------------------------------------------

export interface MoveLineNameProduct {
  /** `product.description_sale`, already translated to the move's language. */
  readonly descriptionSale: string | false;
  /** `product.description_purchase`, already translated. */
  readonly descriptionPurchase: string | false;
}

export interface MoveLineNameMove {
  readonly id: OpaqueId;
  /** `move.inalterable_hash`: the compute only runs when it is exactly False. */
  readonly inalterableHash: string | false;
  readonly paymentReference: string | false;
  readonly ref: string | false;
  readonly moveType: string;
  /** `len(move.invoice_payment_term_id.line_ids)`: the installments of the payment term. */
  readonly invoicePaymentTermLineCount: number;
}

export interface MoveLineNameOrigin {
  readonly name: string | false;
  readonly productId: OpaqueId | null;
}

export interface MoveLineNameLine {
  readonly id: OpaqueId;
  readonly moveId: OpaqueId;
  readonly displayType: MoveLineDisplayType;
  readonly productId: OpaqueId | null;
  /** `line.journal_id.type`. */
  readonly journalType: string;
  /** `line.name` before the compute. */
  readonly name: string | false;
  /** `line.date_maturity` as an ISO day, or null (sorted as `date.max`). */
  readonly dateMaturity: string | null;
  /** The stored record behind a new one (`line._origin`); null when there is none. */
  readonly origin: MoveLineNameOrigin | null;
}

export interface MoveLineNamesInput {
  /** `move.line_ids | self`: every line of the moves, plus any new line of self. */
  readonly lines: readonly MoveLineNameLine[];
  readonly moves: readonly MoveLineNameMove[];
  /** Product fields by id, with the language already applied. */
  readonly products: ReadonlyMap<OpaqueId, MoveLineNameProduct>;
}

function productName(
  journalType: string,
  productId: OpaqueId | null,
  products: ReadonlyMap<OpaqueId, MoveLineNameProduct>,
): string | false {
  if (isFalsyId(productId)) return false;
  const product = products.get(productId);
  if (!product) throw new Error(`product ${String(productId)} not provided`);
  const values: string[] = [];
  if (journalType === 'sale' && product.descriptionSale) values.push(product.descriptionSale);
  else if (journalType === 'purchase' && product.descriptionPurchase) {
    values.push(product.descriptionPurchase);
  }
  return values.length ? values.join('\n') : false;
}

/**
 * _compute_name: product descriptions for product lines, and the installment
 * names of payment-term lines. `_get_lang` is the caller's: it hands the
 * already-translated product fields. Returns the resulting name of every line.
 */
export function computeMoveLineNames(input: MoveLineNamesInput): Map<OpaqueId, string | false> {
  const moveById = new Map(input.moves.map((move) => [move.id, move]));
  const moveOf = (line: MoveLineNameLine): MoveLineNameMove => {
    const move = moveById.get(line.moveId);
    if (!move) throw new Error(`move ${String(line.moveId)} not provided`);
    return move;
  };
  const getName = (line: { journalType: string; productId: OpaqueId | null }): string | false =>
    productName(line.journalType, line.productId, input.products);

  // (self.move_id.line_ids | self).filtered(payment_term)
  //   .sorted(date_maturity or date.max).grouped('move_id')
  const termByMove = new Map<OpaqueId, MoveLineNameLine[]>();
  const termLines = input.lines
    .filter((line) => line.displayType === 'payment_term')
    .sort((a, b) => {
      const left = a.dateMaturity ?? DATE_MAX;
      const right = b.dateMaturity ?? DATE_MAX;
      return left < right ? -1 : left > right ? 1 : 0;
    });
  for (const line of termLines) {
    const group = termByMove.get(line.moveId);
    if (group) group.push(line);
    else termByMove.set(line.moveId, [line]);
  }

  const result = new Map<OpaqueId, string | false>();
  for (const line of input.lines) {
    let name = line.name;
    const move = moveOf(line);
    if (move.inalterableHash === false) {
      if (line.displayType === 'payment_term') {
        const lines = termByMove.get(line.moveId) ?? [];
        let termName: string | false;
        if (move.paymentReference && move.ref && move.paymentReference !== move.ref) {
          termName = `${move.ref} - ${move.paymentReference}`;
        } else if (move.paymentReference) {
          termName = move.paymentReference;
        } else if ((move.moveType === 'in_invoice' || move.moveType === 'in_refund') && move.ref) {
          termName = move.ref;
        } else {
          termName = false;
        }
        if (move.invoicePaymentTermLineCount > 1) {
          const index = lines.findIndex((term) => term.id === line.id);
          const number = index === -1 ? lines.length : index;
          termName = `${termName || ''} installment #${number + 1}`.replace(/^\s+/, '');
        }
        if (termName) name = termName;
      }
      if (!isFalsyId(line.productId) && !NO_NAME_DISPLAY_TYPES.has(line.displayType)) {
        const origin = line.origin;
        const originName = origin
          ? getName({ journalType: line.journalType, productId: origin.productId })
          : false;
        if (
          !name ||
          !origin ||
          origin.name === originName ||
          (!isFalsyId(line.productId) && line.productId !== origin.productId)
        ) {
          name = getName(line);
        }
      }
    }
    result.set(line.id, name);
  }
  return result;
}
