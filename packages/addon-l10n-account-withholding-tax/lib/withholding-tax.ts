/**
 * The withholding tax domain and feature-visibility decisions shared by
 * `account.payment` and `account.payment.register`
 * (models/account_withholding_line.py:429-434, models/account_payment.py:48-65,
 * wizards/account_payment_register.py:126-152).
 */

import type { CompanyHierarchy, Domain, PaymentType, TaxUse } from './types';

/**
 * `check_company_domain_parent_of` (odoo/orm/models.py:162-176): a tax is
 * allowed when its company is false or one of the ancestors of an allowed
 * company. The caller supplies the hierarchy the ORM would read from
 * `parent_path`; ids come in root-first order like `parent_path`, then False.
 */
export function companyParentOfDomain(
  companyIds: readonly number[],
  hierarchy: CompanyHierarchy,
): Domain {
  if (companyIds.length === 0) return [['company_id', '=', false]];
  const ids: number[] = [];
  for (const companyId of companyIds) {
    const path: number[] = [];
    const seen = new Set<number>();
    let current: number | null | undefined = companyId;
    while (current != null && !seen.has(current)) {
      path.push(current);
      seen.add(current);
      current = hierarchy.parentById.get(current) ?? null;
    }
    ids.push(...path.reverse());
  }
  return [['company_id', 'in', [...ids, false]]];
}

/**
 * `_get_withholding_tax_domain` (models/account_withholding_line.py:429-434):
 * withholding taxes of the company tree and of the side the payment type
 * implies (outbound money pays purchase withholdings, inbound money collects
 * sale ones). The domain is returned in prefix notation; executing the search
 * is the caller's.
 */
export function getWithholdingTaxDomain(
  companyIds: readonly number[],
  hierarchy: CompanyHierarchy,
  paymentType: PaymentType,
): Domain {
  const taxUse: TaxUse = paymentType === 'outbound' ? 'purchase' : 'sale';
  return [
    '&',
    '&',
    ...companyParentOfDomain(companyIds, hierarchy),
    ['type_tax_use', '=', taxUse],
    ['is_withholding_tax', '=', true],
  ];
}

/** The `account.tax` values the withholding domain filters on. */
export interface WithholdingTaxRef {
  readonly typeTaxUse: TaxUse;
  readonly isWithholdingTax: boolean;
}

/**
 * `filtered_domain` on the withholding domain: the company part is already
 * resolved by the search that produced `taxes`, so only the side and the
 * withholding flag remain.
 */
export function matchesWithholdingTaxDomain(
  tax: WithholdingTaxRef,
  paymentType: PaymentType,
): boolean {
  const taxUse: TaxUse = paymentType === 'outbound' ? 'purchase' : 'sale';
  return tax.typeTaxUse === taxUse && tax.isWithholdingTax;
}

/** Filters the company's withholding taxes like `withholding_taxes.filtered_domain(domain)`. */
export function filterWithholdingTaxes<T extends WithholdingTaxRef>(
  taxes: readonly T[],
  paymentType: PaymentType,
): T[] {
  return taxes.filter((tax) => matchesWithholdingTaxDomain(tax, paymentType));
}

/** Input of `computeDisplayWithholding`. */
export interface DisplayWithholdingValues {
  /** The withholding taxes searched for the company (the company domain already applied). */
  readonly availableWithholdingTaxes: readonly WithholdingTaxRef[];
  /** `payment.payment_type` or `wizard.payment_type`. */
  readonly paymentType: PaymentType;
  /** Wizard only: `any(line.is_refund for line in wizard.line_ids)` inverts the payment type. */
  readonly hasRefundLine?: boolean;
  /** Wizard only; a payment can always be edited. Defaults to true. */
  readonly canEditWizard?: boolean;
  readonly canGroupPayments?: boolean;
  readonly groupPayment?: boolean;
}

/**
 * The `display_withholding` compute of the payment
 * (models/account_payment.py:48-65) and of the register wizard
 * (wizards/account_payment_register.py:126-152): a company without a matching
 * withholding tax hides the feature, and the wizard also hides it when the
 * payment would create several entries (no edit rights, or groupable payments
 * that are not grouped). A refund inverts the payment type before matching.
 */
export function computeDisplayWithholding(values: DisplayWithholdingValues): boolean {
  let paymentType = values.paymentType;
  if (values.hasRefundLine) {
    paymentType = paymentType === 'inbound' ? 'outbound' : 'inbound';
  }
  const taxes = filterWithholdingTaxes(values.availableWithholdingTaxes, paymentType);
  const canEditWizard = values.canEditWizard ?? true;
  const willCreateMultipleEntry =
    !canEditWizard || ((values.canGroupPayments ?? false) && !(values.groupPayment ?? false));
  return taxes.length > 0 && !willCreateMultipleEntry;
}

/**
 * `_compute_withholding_hide_tax_base_account`
 * (models/account_payment.py:67-74, wizards/account_payment_register.py:183-190):
 * the account column is hidden when the company sets a withholding tax base
 * account, since the lines default to it.
 */
export function computeHideTaxBaseAccount(withholdingTaxBaseAccountId: number | null): boolean {
  return withholdingTaxBaseAccountId !== null && withholdingTaxBaseAccountId !== 0;
}
