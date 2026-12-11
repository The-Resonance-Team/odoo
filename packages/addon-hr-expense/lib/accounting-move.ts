// Pure ports of the hr.expense receipt move values and move-line helpers.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned 67611077d3ee)
//   _get_company_paid_move_creation_context :1739-1744
//   _prepare_receipts_vals                  :1897-1918
//   _prepare_move_vals                     :2195-2202
//   _prepare_move_lines_vals               :2204-2217
//   _get_move_line_name                    :2226-2230
// The ORM reads (_get_base_account, the employee fields) are inputs and the
// attachment copy is out of scope.

import type { OpaqueId } from '@odoo/pkg-tax';

/**
 * _get_company_paid_move_creation_context (:1739-1744): the hook adds no
 * context; a company-specific addon would return its own keys.
 */
export function getCompanyPaidMoveCreationContext(): Record<string, never> {
  return {};
}

/**
 * _get_move_line_name (:2226-2230): "employee: expense", the expense name cut
 * at its first line break and 64 characters.
 */
export function getMoveLineName(values: {
  readonly employeeName: string;
  readonly expenseName: string;
}): string {
  const expenseName = values.expenseName.split('\n')[0]!.slice(0, 64);
  return `${values.employeeName}: ${expenseName}`;
}

/** One `account.move.line` create dict; a key absent from the source stays undefined. */
export interface MoveLineVals {
  readonly name: string;
  readonly accountId: bigint | null;
  readonly quantity?: number;
  readonly priceUnit?: number;
  readonly productId?: bigint | null;
  readonly productUomId?: bigint | null;
  readonly analyticDistribution?: Readonly<Record<string, number>> | null;
  readonly expenseId?: bigint;
  readonly partnerId?: bigint | null;
  readonly taxIds?: readonly number[];
  readonly taxTagIds?: readonly OpaqueId[];
  readonly amountCurrency?: number;
  readonly balance?: number;
  readonly currencyId?: bigint | null;
}

/** _prepare_move_vals (:2195-2202): a forced '/' name and the expense set. */
export interface MoveVals {
  readonly name: string;
  readonly expenseIds: readonly bigint[];
}

export function prepareMoveVals(expenseIds: readonly bigint[]): MoveVals {
  return { name: '/', expenseIds: [...expenseIds] };
}

export interface MoveLinesValsValues {
  readonly employeeName: string;
  readonly expenseName: string;
  /** `_get_base_account().id`, resolved by the caller. */
  readonly baseAccountId: bigint | null;
  readonly quantity: number;
  readonly priceUnit: number;
  readonly productId: bigint | null;
  readonly productUomId: bigint | null;
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
  readonly expenseId: bigint;
  readonly paymentMode: string | null;
  /** `employee_id.sudo().work_contact_id.id`. */
  readonly employeeWorkContactId: bigint | null;
  readonly taxIds: readonly number[];
}

/**
 * _prepare_move_lines_vals (:2204-2217): the base line of a receipt move. The
 * quantity defaults to 1, and the partner is the employee work contact unless
 * the company paid the expense.
 */
export function prepareMoveLinesVals(values: MoveLinesValsValues): MoveLineVals {
  return {
    name: getMoveLineName(values),
    accountId: values.baseAccountId,
    quantity: values.quantity || 1,
    priceUnit: values.priceUnit,
    productId: values.productId,
    productUomId: values.productUomId,
    analyticDistribution: values.analyticDistribution,
    expenseId: values.expenseId,
    partnerId: values.paymentMode === 'company_account' ? null : values.employeeWorkContactId,
    taxIds: [...values.taxIds],
  };
}

export interface ReceiptExpenseVals {
  readonly id: bigint;
  readonly name: string;
  /** `expense._prepare_move_lines_vals()`. */
  readonly moveLine: MoveLineVals;
}

export interface ReceiptEmployeeGroup {
  readonly employeeId: bigint;
  readonly employeeName: string;
  /** `employee.work_contact_id.id`. */
  readonly workContactId: bigint | null;
  /** `employee.user_partner_id.id`. */
  readonly userPartnerId: bigint | null;
  readonly primaryBankAccountId: bigint | null;
  /** `expenses.company_currency_id.id`: the first expense of the group. */
  readonly companyCurrencyId: bigint | null;
  /** `expenses.company_id.id`: the first expense of the group. */
  readonly companyId: bigint | null;
  readonly expenses: readonly ReceiptExpenseVals[];
}

export interface ReceiptMoveVals extends MoveVals {
  readonly ref: string;
  readonly moveType: 'in_receipt';
  readonly partnerId: bigint | null;
  readonly commercialPartnerId: bigint | null;
  readonly currencyId: bigint | null;
  readonly companyId: bigint | null;
  readonly lineIds: readonly MoveLineVals[];
  readonly partnerBankId: bigint | null;
}

/**
 * _prepare_receipts_vals (:1897-1918): one receipt move per employee group,
 * with the expense base lines, the employee as partner and the employee
 * partner as commercial partner. Attachment copying is out of scope.
 */
export function prepareReceiptsVals(groups: readonly ReceiptEmployeeGroup[]): ReceiptMoveVals[] {
  return groups.map((group) => ({
    ...prepareMoveVals(group.expenses.map((expense) => expense.id)),
    ref:
      group.expenses.length === 1 ? group.expenses[0]!.name : `Expenses of ${group.employeeName}`,
    moveType: 'in_receipt',
    partnerId: group.workContactId,
    commercialPartnerId: group.userPartnerId,
    currencyId: group.companyCurrencyId,
    companyId: group.companyId,
    lineIds: group.expenses.map((expense) => expense.moveLine),
    partnerBankId: group.primaryBankAccountId,
  }));
}
