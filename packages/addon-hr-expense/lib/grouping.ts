// Pure ports of the hr.expense grouping and attachment computes.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _compute_same_receipt_expense_ids :882-904
//   _compute_duplicate_expense_ids    :906-930
//   _compute_split_expense_count     :727-741
//   _compute_nb_attachment           :944-954
// The read groups (attachment checksums, split counts, attachment counts) are
// inputs; the SQL and the many2many writes stay in the caller.

function compareIds(left: bigint, right: bigint): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export interface SameReceiptExpense {
  readonly id: bigint;
  /** `attachment_ids.checksum`, in recordset order. */
  readonly attachmentChecksums: readonly string[];
  readonly splitExpenseOriginId: bigint | null;
}

export interface SameReceiptValues {
  readonly expenses: readonly SameReceiptExpense[];
  /** ir.attachment read group over hr.expense: checksum -> res ids. */
  readonly expenseIdsByChecksum: ReadonlyMap<string, readonly bigint[]>;
}

/**
 * _compute_same_receipt_expense_ids (:882-904): for each expense with
 * attachments and no split origin, the other expenses sharing any attachment
 * checksum. Odoo clears the field first (empty arrays here) and removes the
 * expense itself from the checksum group, raising KeyError when it is absent;
 * the port throws instead. Odoo's set order is unspecified: ids are sorted.
 */
export function computeSameReceiptExpenseIds(values: SameReceiptValues): Map<bigint, bigint[]> {
  const result = new Map<bigint, bigint[]>();
  for (const expense of values.expenses) result.set(expense.id, []);

  const withAttachments = values.expenses.filter(
    (expense) => expense.attachmentChecksums.length > 0 && expense.splitExpenseOriginId === null,
  );
  if (withAttachments.length === 0) return result;

  for (const expense of withAttachments) {
    const sameReceiptIds = new Set<bigint>();
    for (const checksum of expense.attachmentChecksums) {
      for (const id of values.expenseIdsByChecksum.get(checksum) ?? []) {
        sameReceiptIds.add(id);
      }
    }
    if (!sameReceiptIds.delete(expense.id)) {
      throw new Error(`attachment checksum group does not contain expense ${expense.id}`);
    }
    result.set(expense.id, [...sameReceiptIds].sort(compareIds));
  }
  return result;
}

export interface DuplicateExpenseRow {
  readonly id: bigint;
  readonly employeeId: bigint | null;
  readonly productId: bigint | null;
  readonly date: string | null;
  readonly totalAmountCurrency: number;
  readonly companyId: bigint | null;
  readonly currencyId: bigint | null;
}

export interface DuplicateExpenseValues {
  /** Every hr.expense row, the `he` side of the SQL join. */
  readonly table: readonly DuplicateExpenseRow[];
  /** The expenses being computed, the `ex` side and `expenses.ids`. */
  readonly expenseIds: readonly bigint[];
}

// SQL equality never matches NULL, so a row with a NULL join field forms no group.
function duplicateKey(row: DuplicateExpenseRow): string | null {
  if (
    row.employeeId === null ||
    row.productId === null ||
    row.date === null ||
    row.companyId === null ||
    row.currencyId === null ||
    !row.totalAmountCurrency
  ) {
    return null;
  }
  return [
    row.employeeId,
    row.productId,
    row.date,
    row.totalAmountCurrency,
    row.companyId,
    row.currencyId,
  ].join('\u0000');
}

/**
 * _compute_duplicate_expense_ids (:906-930): the SQL groups equal
 * (employee, product, date, total currency, company, currency) rows with more
 * than one id and assigns each selected expense of such a group the whole
 * group. The port returns one entry per assigned expense in selection order;
 * the ARRAY_AGG order is unspecified, so ids are sorted. The join fields are
 * compared as SQL does (a NULL never joins).
 */
export function computeDuplicateExpenseIds(values: DuplicateExpenseValues): Map<bigint, bigint[]> {
  const selected = new Set(values.expenseIds);
  const idsByKey = new Map<string, Set<bigint>>();
  for (const row of values.table) {
    const key = duplicateKey(row);
    if (key === null) continue;
    let ids = idsByKey.get(key);
    if (!ids) {
      ids = new Set();
      idsByKey.set(key, ids);
    }
    ids.add(row.id);
  }

  const result = new Map<bigint, bigint[]>();
  const seenKeys = new Set<string>();
  const assigned = new Set<bigint>();
  for (const row of values.table) {
    if (!selected.has(row.id) || assigned.has(row.id)) continue;
    const key = duplicateKey(row);
    if (key === null || seenKeys.has(key)) continue;
    seenKeys.add(key);
    const ids = [...(idsByKey.get(key) ?? [])].sort(compareIds);
    if (ids.length <= 1) continue;
    const group = new Set(ids);
    for (const id of ids) {
      if (!selected.has(id) || assigned.has(id) || !group.has(id)) continue;
      result.set(id, ids);
      assigned.add(id);
    }
  }
  return result;
}

export interface SplitExpenseCountValues {
  readonly splitExpenseOriginId: bigint | null;
  /** The read group count keyed by split origin id. */
  readonly countByOriginId: ReadonlyMap<bigint, number>;
}

/** _compute_split_expense_count (:727-741): the split siblings of the expense, 0 without origin. */
export function computeSplitExpenseCount(values: SplitExpenseCountValues): number {
  if (values.splitExpenseOriginId === null) return 0;
  return values.countByOriginId.get(values.splitExpenseOriginId) ?? 0;
}

export interface NbAttachmentValues {
  /** `expense._origin.id`; null for a new record. */
  readonly originId: bigint | null;
  /** The ir.attachment read group count keyed by res id. */
  readonly countByResId: ReadonlyMap<bigint, number>;
}

/** _compute_nb_attachment (:944-954): the attachments of the origin record, 0 for a new one. */
export function computeNbAttachment(values: NbAttachmentValues): number {
  if (values.originId === null) return 0;
  return values.countByResId.get(values.originId) ?? 0;
}
