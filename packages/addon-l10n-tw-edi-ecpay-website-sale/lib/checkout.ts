import { isEcpayEnabled, type EcpayCompany } from './company';

/**
 * Checkout-step decisions of the ECPay website-sale bridge.
 *
 * l10n_tw_edi_ecpay_website_sale/models/website_checkout_step.py and
 * models/website.py.
 */

/** data/data.xml:8, and the href both models test. */
export const INVOICING_INFO_STEP_HREF = '/shop/l10n_tw_invoicing_info';

export interface InvoicingInfoCompletionInput {
  readonly company: EcpayCompany;
  readonly requirePaperFormat?: boolean;
  readonly carrierType?: string | false;
  readonly loveCode?: string | false;
}

/**
 * models/website_checkout_step.py:14-20
 * `_check_l10n_tw_invoicing_info_completion`: the step is incomplete when
 * ECPay is enabled, no paper copy is required and neither a carrier type nor
 * a love code is set. Returns the step href then, otherwise undefined
 * (Odoo's None).
 */
export function checkInvoicingInfoCompletion(
  input: InvoicingInfoCompletionInput,
): string | undefined {
  if (
    isEcpayEnabled(input.company) &&
    !input.requirePaperFormat &&
    !(input.carrierType || input.loveCode)
  ) {
    return INVOICING_INFO_STEP_HREF;
  }
  return undefined;
}

export interface CheckoutStepCompletionInput extends InvoicingInfoCompletionInput {
  readonly stepHref: string;
}

/**
 * models/website_checkout_step.py:9-12 `_validate_completion`: the
 * invoicing-info href is dispatched to its check; for every other step
 * undefined is returned, which is where Odoo falls through to `super()`.
 */
export function validateCheckoutStepCompletion(
  input: CheckoutStepCompletionInput,
): string | undefined {
  if (input.stepHref === INVOICING_INFO_STEP_HREF) {
    return checkInvoicingInfoCompletion(input);
  }
  return undefined;
}

/** One leaf of an Odoo domain, e.g. `['step_href', '!=', '/shop/...']`. */
export type CheckoutStepDomainLeaf = readonly [field: string, operator: string, value: unknown];

export interface BreadcrumbInput {
  readonly company: EcpayCompany;
  readonly requirePaperFormat?: boolean;
}

/**
 * models/website.py:10-17 `_get_breadcrumb_checkout_steps_domain`: the
 * invoicing-info step is excluded from the breadcrumb unless ECPay is
 * enabled and the partner does not require a paper copy.
 */
export function shouldExcludeInvoicingInfoStep(input: BreadcrumbInput): boolean {
  return !(isEcpayEnabled(input.company) && !input.requirePaperFormat);
}

/**
 * The leaf Odoo ANDs into the breadcrumb domain with
 * `Domain('step_href', '!=', '/shop/l10n_tw_invoicing_info')`.
 *
 * The checkout breadcrumb domain is a conjunction of leaves
 * (website_sale/models/website.py:1168-1175), so appending the leaf to a
 * conjunctive base is the same logical AND. An arbitrary boolean domain tree
 * is not modeled.
 */
export function addInvoicingInfoBreadcrumbDomain(
  base: readonly CheckoutStepDomainLeaf[],
  input: BreadcrumbInput,
): CheckoutStepDomainLeaf[] {
  if (!shouldExcludeInvoicingInfoStep(input)) {
    return [...base];
  }
  return [...base, ['step_href', '!=', INVOICING_INFO_STEP_HREF]];
}
