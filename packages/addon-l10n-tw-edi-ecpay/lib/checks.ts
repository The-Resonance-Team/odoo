/**
 * Pre-flight validators of the ECPay payloads.
 *
 * They return Odoo's messages instead of raising UserError, so the caller
 * decides between a chatter message and an error.
 */

import type { EcpayLineLike } from './ecpay';
import { reformatPhoneNumber } from './phone';
import { checkTaxTypeOnInvoiceLines, determineTaxTypes } from './tax-type';

/** The partner values the invoice checks read. */
export interface EcpayCheckPartner {
  readonly vat?: string | false;
  readonly addressInline?: string | false;
  readonly email?: string | false;
  readonly phone?: string | false;
  readonly hasVat: boolean;
}

export interface InvoiceJsonCheckInput {
  readonly companyMerchantId?: string | false;
  readonly isPrint: boolean;
  readonly partner: EcpayCheckPartner;
  readonly isB2b: boolean;
  readonly invoiceType: string | false;
  readonly clearanceMark?: string | false;
  readonly zeroTaxRateReason?: string | false;
  readonly lines: readonly EcpayLineLike[];
  readonly websiteId?: number | false;
  readonly hasWebsiteField?: boolean;
}

export interface InvoiceJsonCheckResult {
  readonly errors: readonly string[];
  /** Odoo's branch when there are errors: chatter message on a website, else a UserError. */
  readonly delivery: 'none' | 'message' | 'user-error';
}

/**
 * l10n_tw_edi_ecpay/models/account_move.py:413-459
 * `_l10n_tw_edi_check_before_generate_invoice_json`.
 *
 * Odoo joins the errors with newlines under an `Error:` prefix and either
 * posts them on the invoice (website context) or raises. The rewrite returns
 * the list and that delivery decision.
 */
export function checkBeforeGenerateInvoiceJson(
  input: InvoiceJsonCheckInput,
): InvoiceJsonCheckResult {
  const errors: string[] = [];

  if (!input.companyMerchantId) {
    errors.push('Please fill in the ECpay API information in the Setting!');
  }

  if ((input.isPrint || Boolean(input.partner.vat)) && !input.partner.addressInline) {
    errors.push('Please fill in the customer address for printing Ecpay invoice.');
  }

  if (!input.partner.email && !input.partner.phone) {
    errors.push('Please fill in the customer email or phone number for Ecpay invoice creation.');
  }

  if (input.partner.phone) {
    const formattedPhone = reformatPhoneNumber(input.partner.phone);
    if (!/^[\d]+$/.test(formattedPhone)) {
      errors.push(
        "Phone number contains invalid characters! It should be in the format: '+886 0997624293'.",
      );
    }
  }

  if (input.isB2b && !input.partner.hasVat) {
    errors.push('A tax ID is required for company contact or individual contact under a company.');
  }

  if (
    input.isB2b &&
    input.partner.vat &&
    (!/^\d+$/.test(input.partner.vat) || input.partner.vat.length !== 8)
  ) {
    errors.push("The tax ID is invalid. It should be in the format: '12345678'.");
  }

  errors.push(...checkTaxTypeOnInvoiceLines(input.lines));

  const { taxType, isZeroTaxRate } = determineTaxTypes(input.lines);

  if (input.invoiceType === '07' && !['1', '2', '3', '9'].includes(String(taxType))) {
    errors.push(
      'Invoice type 07 must be used with tax type 1, 2, 3 or 9. Please check the tax type on the invoice lines.',
    );
  }

  if (input.invoiceType === '08' && !['3', '4'].includes(String(taxType))) {
    errors.push(
      'Invoice type 08 must be used with tax type 3 or 4. Please check the tax type on the invoice lines.',
    );
  }

  if (isZeroTaxRate && (!input.clearanceMark || !input.zeroTaxRateReason)) {
    errors.push(
      'Clearance mark and zero tax rate reason are required for a zero tax rate invoice.',
    );
  }

  if (errors.length === 0) {
    return { errors, delivery: 'none' };
  }
  return {
    errors,
    delivery: input.hasWebsiteField && input.websiteId ? 'message' : 'user-error',
  };
}

export interface IssueAllowanceCheckInput {
  readonly ecpayInvoiceId?: string | false;
  readonly invoiceName: string;
  readonly isB2b: boolean;
  readonly refundAgreementType?: string | false;
  readonly partnerEmail?: string | false;
  readonly partnerPhone?: string | false;
  readonly allowanceNotifyWay?: string | false;
}

/**
 * account_move.py:629-643 `_l10n_tw_edi_check_before_generate_issue_allowance_json`.
 *
 * Odoo raises at the first failure; the rewrite returns that first message
 * (or null). The first message keeps Odoo's trailing space.
 */
export function checkBeforeGenerateIssueAllowanceJson(
  input: IssueAllowanceCheckInput,
): string | null {
  if (!input.ecpayInvoiceId) {
    return `You cannot issue an allowance for invoice ${input.invoiceName} as it was not sent to Ecpay. `;
  }

  if ((input.isB2b || input.refundAgreementType === 'online') && !input.partnerEmail) {
    return 'Customer email is needed for notification';
  }

  if (
    !input.isB2b &&
    ((input.allowanceNotifyWay === 'email' && !input.partnerEmail) ||
      (input.allowanceNotifyWay === 'phone' && !input.partnerPhone))
  ) {
    return `Customer ${input.allowanceNotifyWay} is needed for notification`;
  }

  return null;
}
