import { isTwFiscalEcpayEnabled, type EcpayCompany } from './company';

/**
 * res.partner ECPay paper-format decisions.
 *
 * l10n_tw_edi_ecpay_website_sale/models/res_partner.py and
 * controllers/main.py:156-237.
 */

/** models/res_partner.py:7. */
export const REQUIRE_PAPER_FORMAT_FIELD = 'l10n_tw_edi_require_paper_format';

/**
 * models/res_partner.py:12-14 `_commercial_fields`: the paper-format field is
 * appended to the super list. Odoo does not deduplicate, so neither does this.
 */
export function addRequirePaperFormatCommercialField(fields: readonly string[]): string[] {
  return [...fields, REQUIRE_PAPER_FORMAT_FIELD];
}

export interface AddressFormEcpayInput {
  /** Whether `partner_sudo` is set; Odoo guards on it first. */
  readonly hasPartner: boolean;
  readonly company: EcpayCompany;
  readonly requirePaperFormat?: boolean;
}

export interface AddressFormEcpayValues {
  readonly l10n_tw_edi_require_paper_format?: boolean;
}

/**
 * controllers/main.py:156-167 `_prepare_address_form_values`: when a partner
 * is given, the website company's fiscal country is TW and ECPay is enabled,
 * the partner's paper-format flag is added to the rendering values;
 * otherwise the super values are returned unchanged.
 */
export function prepareAddressFormEcpayValues(
  input: AddressFormEcpayInput,
): AddressFormEcpayValues {
  if (!input.hasPartner || !isTwFiscalEcpayEnabled(input.company)) {
    return {};
  }
  return { l10n_tw_edi_require_paper_format: Boolean(input.requirePaperFormat) };
}

export interface AddressEcpayPlanInput {
  readonly company: EcpayCompany;
  readonly parentName?: string | false;
  readonly vat?: string | false;
  /** `extra_form_data['l10n_tw_edi_require_paper_format']`, the "1"/"0" option. */
  readonly requirePaperFormatOption?: string | false;
  /** Whether `partner_sudo.parent_id` is set. */
  readonly partnerHasParent: boolean;
}

export interface AddressCompanyContactPlan {
  readonly action: 'create' | 'write';
  readonly name: string;
  readonly vat?: string | false;
  readonly requirePaperFormat: boolean;
}

export interface AddressEcpayPlan {
  readonly isPrint: boolean;
  readonly companyContact?: AddressCompanyContactPlan;
  readonly partnerRequirePaperFormat?: boolean;
  readonly orderIsPrint: boolean;
}

/**
 * controllers/main.py:190-237 `_create_or_update_address`: after `super()`,
 * for a TW ECPay company a B2B address (a company name) always requires a
 * paper copy while a B2C address follows the form option "1"; the company
 * contact is created or written, the B2C partner flag is set, and the order
 * print flag is always written. Returns undefined when Odoo would do nothing.
 *
 * The partner and order writes are the caller's; this only decides them.
 */
export function planAddressEcpayValues(input: AddressEcpayPlanInput): AddressEcpayPlan | undefined {
  if (!isTwFiscalEcpayEnabled(input.company)) {
    return undefined;
  }
  const isPrint = input.parentName ? true : input.requirePaperFormatOption === '1';
  if (input.parentName) {
    return {
      isPrint,
      companyContact: {
        action: input.partnerHasParent ? 'write' : 'create',
        name: input.parentName,
        vat: input.vat,
        requirePaperFormat: isPrint,
      },
      orderIsPrint: isPrint,
    };
  }
  return {
    isPrint,
    partnerRequirePaperFormat: isPrint,
    orderIsPrint: isPrint,
  };
}
