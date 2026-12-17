// Pure ports of the Odoo 20 `account_update_tax_tags` wizard decisions
// (`wizard/account_update_tax_tags_wizard.py`). The SQL update, the ORM
// search/write and the wizard model stay out of scope; this module keeps the
// decisions the SQL encodes: the date_from compute, the lock-date warning, the
// child-tax refusal and the repartition document type of a base line.
//
// Sources:
//   odoo-old/addons/account_update_tax_tags/wizard/account_update_tax_tags_wizard.py:22-32,35-170,172-181

import type { MoveType } from '@odoo/addon-account';

/** `fields.Date.add(date, days)`: the calendar arithmetic of `tax_lock_date + timedelta(days=1)`. */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const parsed = new Date(0);
  parsed.setUTCFullYear(year!, month! - 1, day!);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  const padded = (value: number, length: number): string => String(value).padStart(length, '0');
  return `${padded(parsed.getUTCFullYear(), 4)}-${padded(parsed.getUTCMonth() + 1, 2)}-${padded(parsed.getUTCDate(), 2)}`;
}

export interface DateFromInput {
  readonly taxLockDate: string | null;
  /** `fields.Date.context_today(self)`; the caller supplies it, this module reads no clock. */
  readonly today: string;
}

/** `_compute_date_from` (`:22-26`): the day after the tax lock date, else today. */
export function computeDateFrom(input: DateFromInput): string {
  return input.taxLockDate ? addDays(input.taxLockDate, 1) : input.today;
}

/** `_compute_display_lock_date_warning` (`:28-32`): a date_from before the tax lock date warns. */
export function computeDisplayLockDateWarning(
  taxLockDate: string | null,
  dateFrom: string,
): boolean {
  return taxLockDate !== null && dateFrom < taxLockDate;
}

/** A parent tax and the child taxes it groups. */
export interface TaxWithChildren {
  readonly childrenIds: readonly number[];
}

/** `UserError` of `update_amls_tax_tags`: a child tax shared by two parents is refused. */
export class SharedChildTaxError extends Error {
  constructor() {
    super('Update with children taxes that are child of multiple parents is not supported.');
    this.name = 'SharedChildTaxError';
  }
}

/**
 * `update_amls_tax_tags` (`:172-181`): the flat child list keeps duplicates while
 * `parent_taxes.children_tax_ids.ids` is a recordset union, so a longer flat list
 * means one child belongs to several parents.
 */
export function checkChildrenTaxesNotShared(parentTaxes: readonly TaxWithChildren[]): void {
  const childrenIds = parentTaxes.flatMap((tax) => tax.childrenIds);
  if (childrenIds.length > new Set(childrenIds).size) throw new SharedChildTaxError();
}

/** `COALESCE(caba_origin_move.move_type, move.move_type)` (`:80`). */
export function effectiveMoveType(
  moveType: MoveType,
  cashBasisOriginMoveType: MoveType | null | undefined,
): MoveType {
  return cashBasisOriginMoveType ?? moveType;
}

/** `account.tax.type_tax_use`. */
export type TaxTypeUse = 'sale' | 'purchase' | 'none';

/** `account.tax.repartition.line.document_type`. */
export type RepartitionDocumentType = 'invoice' | 'refund';

export interface BaseLineDocumentTypeInput {
  /** The effective move type (see `effectiveMoveType`). */
  readonly moveType: MoveType;
  /** `COALESCE(parent_tax.type_tax_use, tax.type_tax_use)`. */
  readonly taxTypeUse: TaxTypeUse;
  readonly balance: number;
}

/**
 * The `document_type` of the base repartition line the SQL joins for a base line
 * (`:95-130`). `null` means no line matches (a tax without type, or a move type
 * outside the invoice/refund/receipt/entry list), so the line's tag is cleared.
 */
export function selectBaseLineDocumentType(
  input: BaseLineDocumentTypeInput,
): RepartitionDocumentType | null {
  switch (input.moveType) {
    case 'in_invoice':
    case 'out_invoice':
    case 'in_receipt':
    case 'out_receipt':
      return 'invoice';
    case 'in_refund':
    case 'out_refund':
      return 'refund';
    case 'entry':
      // balance 0 counts as an invoice for both tax types ("impossible to decide ... invoice by default").
      if (input.taxTypeUse === 'sale') return input.balance <= 0 ? 'invoice' : 'refund';
      if (input.taxTypeUse === 'purchase') return input.balance >= 0 ? 'invoice' : 'refund';
      return null;
    default:
      return null;
  }
}

/**
 * The taxes whose repartition lines a base line joins,
 * `tax.id = COALESCE(taxes_filiation.child_tax, aml_to_tax.account_tax_id)` (`:105-111`):
 * every child of a group tax, else the tax itself.
 */
export function baseLineTaxIds(
  parentTaxId: number,
  childTaxIds: readonly number[],
): readonly number[] {
  return childTaxIds.length > 0 ? childTaxIds : [parentTaxId];
}
