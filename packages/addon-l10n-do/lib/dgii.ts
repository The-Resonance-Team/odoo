// Pure port of the DGII report field selections of l10n_do.
//
// Source: odoo-old/addons/l10n_do/models/account_move.py:7-38 and
// odoo-old/addons/l10n_do/models/account_tax.py:8-21 (Odoo 20 @
// 67611077d3ee). These are the 606 purchase-report fields; 607 (sales) has
// no field in this addon. ORM fields, views and the report export stay out.

/** One selection value: the stored key and its English label. */
export interface DoSelectionValue {
  readonly value: string;
  readonly label: string;
}

/** account.move.l10n_do_purchase_type (account_move.py:7-24). */
export const DO_PURCHASE_TYPES: readonly DoSelectionValue[] = Object.freeze([
  { value: '1', label: '1 - Personnel Expenses' },
  { value: '2', label: '2 - Expenses for Work, Supplies and Services' },
  { value: '3', label: '3 - Rentals' },
  { value: '4', label: '4 - Fixed Asset Expenses' },
  { value: '5', label: '5 - Representation Expenses' },
  { value: '6', label: '6 - Other Admitted Deductions' },
  { value: '7', label: '7 - Financial Expenses' },
  { value: '8', label: '8 - Extraordinary Expenses' },
  { value: '9', label: '9 - Purchases and Expenses Part of the Cost of Sales' },
  { value: '10', label: '10 - Asset Acquisitions' },
  { value: '11', label: '11 - Insurance Expenses' },
]);

/** account.move.l10n_do_payment_type (account_move.py:25-38). */
export const DO_PAYMENT_TYPES: readonly DoSelectionValue[] = Object.freeze([
  { value: '1', label: '1 - Cash' },
  { value: '2', label: '2 - Check / Transfer / Deposit' },
  { value: '3', label: '3 - Credit / Debit Card' },
  { value: '4', label: '4 - Credit Purchase' },
  { value: '5', label: '5 - Barter' },
  { value: '6', label: '6 - Credit Notes' },
  { value: '7', label: '7 - Mixed' },
]);

/** account.tax.l10n_do_isr_type (account_tax.py:8-21). */
export const DO_ISR_TYPES: readonly DoSelectionValue[] = Object.freeze([
  { value: '1', label: '1 - Rentals' },
  { value: '2', label: '2 - Service Fees' },
  { value: '3', label: '3 - Other Income' },
  { value: '4', label: '4 - Other Income (Presumed Income)' },
  { value: '5', label: '5 - Interest Paid to Resident Legal Entities' },
  { value: '6', label: '6 - Interest Paid to Resident Individuals' },
  { value: '7', label: '7 - Withholding to State Suppliers' },
  { value: '8', label: '8 - Telephone Games' },
  { value: '9', label: '9 - Bovine Meat Livestock Subsector Withholdings' },
]);

/** The field default of l10n_do_purchase_type (account_move.py:23). */
export const DO_PURCHASE_TYPE_DEFAULT = '9';

/** The field default of l10n_do_payment_type (account_move.py:37). */
export const DO_PAYMENT_TYPE_DEFAULT = '2';

/**
 * `_l10n_do_get_ncf` (account_move.py:50-58): the fiscal document number when
 * the move uses documents, its reference otherwise, and '' when empty. The
 * recordset tolerance is just null/undefined handling here.
 */
export function doNcf(input: {
  readonly useDocuments: boolean;
  readonly documentNumber?: string | null;
  readonly ref?: string | null;
}): string {
  if (input.useDocuments) return input.documentNumber ?? '';
  return input.ref ?? '';
}
