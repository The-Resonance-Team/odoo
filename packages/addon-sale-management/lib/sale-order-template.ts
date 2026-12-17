// sale.order.template computes and checks (odoo-old/addons/sale_management/
// models/sale_order_template.py):
//   _compute_require_signature   :85-90
//   _compute_prepayment_percent  :92-100
//   _compute_user_has_access     :102-113
//   _compute_has_productless_lines :133-139
//   _check_company_id            :143-189
//   _check_prepayment_percent    :191-197
//   unlink_section_template      :388-399
//   _get_catalog_currency        :403-405
//
// Searches, access rules and unlinks stay in the caller.

export function computeTemplateRequireSignature(portalConfirmationSign: boolean): boolean {
  return portalConfirmationSign;
}

export interface PrepaymentPercentInput {
  readonly portalConfirmationPay: boolean;
  /** The company's prepayment percent. */
  readonly prepaymentPercent: number;
}

/** _compute_prepayment_percent: the company percent when payment is required, else 0. */
export function computeTemplatePrepaymentPercent(input: PrepaymentPercentInput): number {
  return input.portalConfirmationPay ? input.prepaymentPercent : 0;
}

export interface UserHasAccessInput {
  readonly shareTemplate: boolean;
  readonly teamIds: readonly bigint[];
  readonly userInMemberIds: boolean;
  readonly userInTeamUserIds: boolean;
  readonly createUid: bigint | null;
  readonly userId: bigint;
}

/**
 * _compute_user_has_access: a shared template is visible without teams or to a
 * member or leader of one, and the creator always sees it.
 */
export function computeTemplateUserHasAccess(input: UserHasAccessInput): boolean {
  return (
    (input.shareTemplate &&
      (input.teamIds.length === 0 || input.userInMemberIds || input.userInTeamUserIds)) ||
    (input.createUid !== null && input.createUid === input.userId)
  );
}

export interface ProductlessLine {
  readonly productId: bigint | null;
  readonly displayType: string | false | null;
}

/** _compute_has_productless_lines: any line with neither a product nor a display type. */
export function computeHasProductlessLines(lines: readonly ProductlessLine[]): boolean {
  return lines.some((line) => line.productId === null && !line.displayType);
}

export interface TemplateCompanyCheckInput {
  readonly templateCompanyId: bigint | null;
  /** product.company_id of the template's lines (null is a shared product). */
  readonly restrictedProductCompanyIds: readonly (bigint | null)[];
  /**
   * The companies _check_company_domain authorizes: the template company and
   * its parents (a branch template may use parent products, not the reverse).
   */
  readonly authorizedCompanyIds: readonly bigint[];
  readonly templateCompanyDisplayName: string;
  readonly companyDisplayNames: ReadonlyMap<bigint, string>;
}

export type TemplateCompanyCheckResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly code: 'shared-template' | 'multiple-companies' | 'single-company';
      readonly message: string;
    };

export const SHARED_TEMPLATE_PRODUCT_ERROR =
  "Your template cannot contain products from specific companies if it's shared between companies. Please restrict the template access, or remove those products.";

/**
 * _check_company_id: a template containing company-restricted products must
 * have a company; its products must be usable by that company. Odoo raises
 * ValidationError with these messages (English; translation not ported).
 */
export function checkTemplateCompany(input: TemplateCompanyCheckInput): TemplateCompanyCheckResult {
  const restricted = input.restrictedProductCompanyIds.filter(
    (companyId): companyId is bigint => companyId !== null,
  );
  if (restricted.length === 0) return { ok: true };
  if (input.templateCompanyId === null) {
    return { ok: false, code: 'shared-template', message: SHARED_TEMPLATE_PRODUCT_ERROR };
  }

  const authorized = new Set(input.authorizedCompanyIds);
  const unauthorized = restricted.filter((companyId) => !authorized.has(companyId));
  if (unauthorized.length === 0) return { ok: true };

  const unauthorizedCompanies = [...new Set(unauthorized)].map(
    (companyId) => input.companyDisplayNames.get(companyId) ?? String(companyId),
  );
  const templateCompany = input.templateCompanyDisplayName;
  if (unauthorizedCompanies.length > 1) {
    return {
      ok: false,
      code: 'multiple-companies',
      message: `Your template belongs to company ${templateCompany} but contains products from other companies (${unauthorizedCompanies.join(', ')}) that are not accessible to ${templateCompany}.\nPlease change the company of your template or remove the products from other companies.`,
    };
  }
  return {
    ok: false,
    code: 'single-company',
    message: `Your template belongs to company ${templateCompany} but contains products from company (${unauthorizedCompanies[0] ?? ''}) that are not accessible to ${templateCompany}.\nPlease change the company of your template or remove the products from other companies.`,
  };
}

export const PREPAYMENT_PERCENT_ERROR = 'Prepayment percentage must be a valid percentage.';

/**
 * _check_prepayment_percent (:192-197): the percent must be a fraction between
 * 0 and 1. Returns the error message, or null when valid; the caller raises.
 */
export function checkPrepaymentPercent(prepaymentPercent: number): string | null {
  return prepaymentPercent >= 0 && prepaymentPercent <= 1 ? null : PREPAYMENT_PERCENT_ERROR;
}

/** unlink_section_template: only a section template may be unlinked (with sudo). */
export function canUnlinkSectionTemplate(templateType: string | false | null): boolean {
  return templateType === 'section';
}

export interface CatalogCurrencyInput {
  readonly currencyId: bigint | null;
  readonly companyCurrencyId: bigint | null;
  readonly currentCompanyCurrencyId: bigint | null;
}

/** _get_catalog_currency: the template currency, else its company's, else the current company's. */
export function computeCatalogCurrency(input: CatalogCurrencyInput): bigint | null {
  return input.currencyId ?? input.companyCurrencyId ?? input.currentCompanyCurrencyId;
}
