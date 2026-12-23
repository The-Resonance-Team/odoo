import type { Domain, DomainLeaf, WithholdingTaxType } from './types';
import { EARNINGS_TAX_TYPES, isEarningsRegime } from './tax-regime';

/** res.company ancestry: company id -> parent company id, null at the root (Odoo `parent_path`). */
export interface CompanyHierarchy {
  readonly parentById: ReadonlyMap<bigint, bigint | null>;
}

/**
 * `check_company_domain_parent_of` (odoo/orm/models.py:162-176): a record is
 * allowed when its company is false or one of the ancestors of an allowed
 * company. The caller supplies the hierarchy the ORM would read from
 * `parent_path`. Ids come in root-first order like `parent_path`, then False.
 */
export function companyParentOfDomain(
  companyIds: readonly bigint[],
  hierarchy: CompanyHierarchy,
): Domain {
  if (companyIds.length === 0) return [['company_id', '=', false]];
  const ids: bigint[] = [];
  for (const companyId of companyIds) {
    const path: bigint[] = [];
    const seen = new Set<bigint>();
    let current: bigint | null | undefined = companyId;
    while (current != null && !seen.has(current)) {
      path.push(current);
      seen.add(current);
      current = hierarchy.parentById.get(current) ?? null;
    }
    ids.push(...path.reverse());
  }
  return [['company_id', 'in', [...ids, false]]];
}

/** `l10n_ar.partner.tax` values `_check_partner_tax_dates` reads (l10n_ar_partner_tax.py:36-38). */
export interface PartnerTaxDates {
  /** `from_date` ('YYYY-MM-DD') or null. */
  readonly fromDate: string | null;
  /** `to_date` ('YYYY-MM-DD') or null. */
  readonly toDate: string | null;
}

/**
 * `_check_partner_tax_dates` (l10n_ar_partner_tax.py:36-38): a validity range
 * must be ordered. Returns Odoo's ValidationError message or null. ISO days
 * compare chronologically as strings, which is how Odoo compares the dates.
 */
export function checkPartnerTaxDates(values: PartnerTaxDates): string | null {
  if (values.fromDate && values.toDate && values.fromDate >= values.toDate) {
    return '"From date" must be lower than "To date" on Withholding (AR) taxes.';
  }
  return null;
}

/** Input of `partnerTaxRegimeDomain`. */
export interface PartnerTaxRegimeSearch {
  /** The company of the payment (or of the wizard). */
  readonly companyId: bigint;
  readonly companyHierarchy: CompanyHierarchy;
  /** `partner.commercial_partner_id`. */
  readonly commercialPartnerId: bigint;
  /** 'purchase' for a supplier payment, 'sale' for a customer one. */
  readonly typeTaxUse: 'purchase' | 'sale';
  /** `payment.payment_date`; omitted when no date restricts the regimes. */
  readonly date?: string | null;
}

/**
 * The domain `_l10n_ar_get_withholding_taxes_from_regime` searches
 * (res_partner.py:22-39): the l10n_ar.partner.tax rows of the commercial
 * partner for this company, withholding taxes only, of the requested side,
 * active, and in force at the date when one is given.
 */
export function partnerTaxRegimeDomain(search: PartnerTaxRegimeSearch): Domain {
  const domain: (DomainLeaf | '&' | '|' | '!')[] = [
    ...companyParentOfDomain([search.companyId], search.companyHierarchy),
    ['partner_id', '=', search.commercialPartnerId],
    ['tax_id.is_withholding_tax', '=', true],
    ['tax_id.type_tax_use', '=', search.typeTaxUse],
    ['tax_id.active', '=', true],
  ];
  if (search.date) {
    domain.push(
      '&',
      '|',
      ['from_date', '<=', search.date],
      ['from_date', '=', false],
      '|',
      ['to_date', '>=', search.date],
      ['to_date', '=', false],
    );
  }
  return domain;
}

/**
 * `start_of(value, 'month')` and `end_of(value, 'month')` for a date
 * (odoo/tools/date_utils.py:300-375): the first and last calendar day.
 */
export function monthBounds(day: string): { readonly start: string; readonly end: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) throw new Error(`invalid date ${JSON.stringify(day)}; expected YYYY-MM-DD`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) throw new Error(`invalid month in date ${JSON.stringify(day)}`);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${match[1]}-${match[2]}-01`,
    end: `${match[1]}-${match[2]}-${String(lastDay).padStart(2, '0')}`,
  };
}

/** The account.tax values `_l10n_ar_get_period_accumulation` groups by (res_partner.py:41-84). */
export interface PeriodAccumulationTax {
  readonly id: bigint;
  readonly companyId: bigint;
  /** `company_id.root_id`: the accumulation spans the company tree. */
  readonly rootCompanyId: bigint;
  readonly withholdingTaxType: WithholdingTaxType | null;
  /** `l10n_ar_code`: regimes sharing it accumulate together. */
  readonly arcaCode: string | null;
}

/** Input of `periodAccumulationDomains`. */
export interface PeriodAccumulationSearch {
  readonly tax: PeriodAccumulationTax;
  /** `partner.commercial_partner_id`. */
  readonly commercialPartnerId: bigint;
  /** The payment date ('YYYY-MM-DD'). */
  readonly date: string;
  /** The payment being computed, which does not accumulate against itself. */
  readonly excludePaymentId?: bigint | null;
}

/** The four searches `_l10n_ar_get_period_accumulation` runs on account.move.line. */
export interface PeriodAccumulationDomains {
  /** The month, partner and company of the accumulation (with the payment exclusion). */
  readonly lines: Domain;
  /** The regimes grouped by ARCA code, or the tax itself when it has none. */
  readonly regime: Domain;
  /** `tax_line_id any regime`: what was withheld. */
  readonly taxLine: Domain;
  /** `tax_ids any regime`: the base it was withheld on. */
  readonly baseLine: Domain;
}

/**
 * The domains of `_l10n_ar_get_period_accumulation` (res_partner.py:41-84).
 * Only an earnings regime accumulates; Odoo asserts it.
 *
 * The month bounds cover the whole calendar month of the payment. The regime
 * domain groups by ARCA code because accumulation is per regime, falling back
 * to the tax id so that taxes without a code are not all grouped as False.
 */
export function periodAccumulationDomains(
  search: PeriodAccumulationSearch,
): PeriodAccumulationDomains {
  const { tax, date } = search;
  if (!isEarningsRegime(tax.withholdingTaxType)) {
    throw new Error("Doesn't make sense to compute accumulation for other regimes");
  }
  const { start, end } = monthBounds(date);
  const lines: Domain = [
    ['company_id', 'child_of', tax.companyId],
    ['parent_state', '=', 'posted'],
    ['date', '>=', start],
    ['date', '<=', end],
    ['partner_id', '=', search.commercialPartnerId],
  ];
  const common: Domain = search.excludePaymentId
    ? [...lines, ['payment_id', '!=', search.excludePaymentId]]
    : lines;
  const regime: Domain = [
    ['company_id', 'child_of', tax.rootCompanyId],
    ['l10n_ar_withholding_tax_type', 'in', [...EARNINGS_TAX_TYPES]],
    tax.arcaCode ? ['l10n_ar_code', '=', tax.arcaCode] : ['id', '=', tax.id],
  ];
  return {
    lines: common,
    regime,
    taxLine: [...common, ['tax_line_id', 'any', regime]],
    baseLine: [...common, ['tax_ids', 'any', regime]],
  };
}

/**
 * The values `_l10n_ar_get_period_accumulation` returns from its two
 * `_read_group` sums (res_partner.py:73-84): the base balance as accumulated,
 * and the withheld balance negated (tax lines are credits). An absent group
 * sums to Odoo's 0.0.
 */
export function accumulatePeriodValues(
  baseBalance: number | null,
  withheldBalance: number | null,
): { readonly base: number; readonly withheld: number } {
  return { base: baseBalance ?? 0, withheld: withheldBalance ? -withheldBalance : 0 };
}
