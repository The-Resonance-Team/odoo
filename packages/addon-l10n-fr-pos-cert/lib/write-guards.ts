import { PosCertError } from './errors';
import { LINE_FIELDS, orderFieldsFor } from './hash-fields';

const POSTED_STATES: ReadonlySet<string> = new Set(['paid', 'done']);

/** The flags of one `pos.order` before a `write`. */
export interface OrderWriteInput {
  /** `company_id._is_accounting_unalterable()` (l10n_fr, caller-supplied). */
  readonly accountingUnalterable: boolean;
  /** `order.state` before the write. */
  readonly state: string;
  readonly posVersion?: string | false | null;
  readonly hash?: string | false | null;
  readonly sequenceNumber?: number | false | null;
  /** The values about to be written. */
  readonly vals: Readonly<Record<string, unknown>>;
}

export interface OrderWriteDecision {
  /** Odoo's `has_been_posted`: this write posts or invoices an order. */
  readonly hasBeenPosted: boolean;
}

/**
 * The checks at the start of `pos.order.write` (models/pos.py:191-208) for
 * one order: on an unalterable company, posting the order (`state` paid or
 * done in `vals`) sets `has_been_posted`; a posted order refuses to modify
 * any hashed order field (the error lists every field of the version, not just
 * the ones in `vals`, models/pos.py:205); and an existing hash or sequence
 * number can never be overwritten (models/pos.py:207-208).
 */
export function checkOrderWrite(input: OrderWriteInput): OrderWriteDecision {
  if (!input.accountingUnalterable) return { hasBeenPosted: false };

  const hasBeenPosted = input.vals.state === 'paid' || input.vals.state === 'done';
  const orderFields = orderFieldsFor(input.posVersion);
  if (POSTED_STATES.has(input.state) && orderFields.some((field) => field in input.vals)) {
    throw new PosCertError(
      'order_write_forbidden',
      `According to the French law, you cannot modify a point of sale order. Forbidden fields: ${orderFields.join(', ')}.`,
    );
  }
  const overwritesHash = Boolean(input.hash) && 'l10n_fr_hash' in input.vals;
  const overwritesSequence =
    Boolean(input.sequenceNumber) && 'l10n_fr_secure_sequence_number' in input.vals;
  if (overwritesHash || overwritesSequence) {
    throw new PosCertError(
      'inalterability_overwrite',
      'You cannot overwrite the values ensuring the inalterability of the point of sale.',
    );
  }
  return { hasBeenPosted };
}

/**
 * The `filtered` that decides which orders get a sequence number and hash
 * after a posting write (models/pos.py:211-216): only when the write posted an
 * order, on an unalterable company, for an order that has neither value yet.
 */
export function shouldSecureOrder(
  input: Pick<OrderWriteInput, 'accountingUnalterable' | 'hash' | 'sequenceNumber'>,
  hasBeenPosted: boolean,
): boolean {
  return hasBeenPosted && input.accountingUnalterable && !(input.sequenceNumber || input.hash);
}

/** The flags of one `pos.order.line` before a `write`. */
export interface LineWriteState {
  readonly accountingUnalterable: boolean;
  readonly orderHasAccountMove: boolean;
  readonly orderState: string;
}

/**
 * `pos.order.line.write` (models/pos.py:197-203): with a hashed line field in
 * `vals`, any line of an unalterable company whose order is invoiced
 * (`account_move`) or done refuses the write, listing every line field.
 */
export function checkLineWrite(
  vals: Readonly<Record<string, unknown>>,
  lines: readonly LineWriteState[],
): void {
  const touchesHashedField = LINE_FIELDS.some((field) => field in vals);
  if (!touchesHashedField) return;
  const locked = lines.some(
    (line) =>
      line.accountingUnalterable && (line.orderHasAccountMove || line.orderState === 'done'),
  );
  if (locked) {
    throw new PosCertError(
      'line_write_forbidden',
      `According to the French law, you cannot modify a point of sale order line. Forbidden fields: ${LINE_FIELDS.join(', ')}.`,
    );
  }
}

/**
 * `pos.order._unlink_except_pos_so` (models/pos.py:219-224): deleting a POS
 * order is refused on an unalterable company.
 */
export function checkOrderUnlink(accountingUnalterable: boolean): void {
  if (accountingUnalterable) {
    throw new PosCertError(
      'order_unlink_forbidden',
      'According to French law, you cannot delete a point of sale order.',
    );
  }
}

/**
 * `account.fiscal.position.write` (models/account_fiscal_position.py:10-19):
 * changing `tax_ids` of a fiscal position used by at least one POS order is
 * refused; the caller counts those orders.
 */
export function checkFiscalPositionWrite(
  vals: Readonly<Record<string, unknown>>,
  posOrdersUsingFiscalPosition: number,
): void {
  if ('tax_ids' in vals && posOrdersUsingFiscalPosition > 0) {
    throw new PosCertError(
      'fiscal_position_write_forbidden',
      'You cannot modify a fiscal position used in a POS order. You should archive it and create a new one.',
    );
  }
}
