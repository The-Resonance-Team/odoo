import { isTwFiscalEcpayEnabled, type EcpayCompany } from './company';

/**
 * Address-form validation of the ECPay checkout.
 *
 * l10n_tw_edi_ecpay_website_sale/controllers/main.py:169-188.
 */

/**
 * l10n_tw_edi_ecpay/models/account_move.py:381-411 `_reformat_phone_number`:
 * a leading `+` and everything up to the first space are replaced by `0`,
 * then every character that is not a digit or `+` is removed. The `+` is kept
 * on purpose: the caller's full-match validation is what rejects it.
 *
 * The parent addon package owns the same helper; this package is standalone
 * in its wave, so it is repeated here.
 */
export function reformatPhoneNumber(phone: string): string {
  let cleanedNumber = phone;
  if (phone.startsWith('+')) {
    if (phone.includes(' ')) {
      cleanedNumber = `0${phone.slice(phone.indexOf(' ') + 1)}`;
    } else {
      cleanedNumber = `0${phone.slice(1)}`;
    }
  }
  return cleanedNumber.replace(/[^\d+]/g, '');
}

/** The address-form values the ECPay checks read. */
export interface AddressValues {
  readonly phone?: string | false;
  readonly parentName?: string | false;
  readonly vat?: string | false;
}

/** The sets and messages `super()._validate_address_values` already produced. */
export interface AddressValidationBase {
  readonly invalidFields?: Iterable<string>;
  readonly missingFields?: Iterable<string>;
  readonly errorMessages?: readonly string[];
}

export interface AddressValidationInput {
  readonly addressType: string;
  readonly company: EcpayCompany;
  readonly addressValues: AddressValues;
  /**
   * The ECPay `/GetCompanyNameByTaxID` answer for `addressValues.vat`.
   * Odoo calls the check even when the VAT is missing, so the caller passes
   * the answer for the missing value too.
   */
  readonly taxIdIsValid: boolean;
}

export interface AddressValidationResult {
  readonly invalidFields: Set<string>;
  readonly missingFields: Set<string>;
  readonly errorMessages: string[];
}

/** controllers/main.py:180. */
export const PHONE_INVALID_MESSAGE =
  "Phone number contains invalid characters! It should be in the format: '+886 0997624293'.";

/** controllers/main.py:186. */
export const TAX_ID_INVALID_MESSAGE = 'Please enter a valid Tax ID';

/**
 * controllers/main.py:169-188 `_validate_address_values`: only for a billing
 * address of a TW ECPay company, a phone is reformatted and must be all
 * digits, and a B2B address (a company name) needs a VAT that ECPay accepts.
 * A missing VAT is added to missing fields while the failed check still adds
 * it to invalid fields, as in Odoo.
 *
 * Odoo mutates the sets and list returned by `super()`; this returns copies
 * and leaves the base untouched.
 */
export function validateAddressValues(
  base: AddressValidationBase,
  input: AddressValidationInput,
): AddressValidationResult {
  const invalidFields = new Set(base.invalidFields ?? []);
  const missingFields = new Set(base.missingFields ?? []);
  const errorMessages = [...(base.errorMessages ?? [])];

  if (input.addressType !== 'billing' || !isTwFiscalEcpayEnabled(input.company)) {
    return { invalidFields, missingFields, errorMessages };
  }

  const { phone, parentName, vat } = input.addressValues;
  if (phone) {
    const formattedPhone = reformatPhoneNumber(phone);
    if (!/^\d+$/.test(formattedPhone)) {
      invalidFields.add('phone');
      errorMessages.push(PHONE_INVALID_MESSAGE);
    }
  }
  if (parentName) {
    if (!vat) {
      missingFields.add('vat');
    }
    if (!input.taxIdIsValid) {
      invalidFields.add('vat');
      errorMessages.push(TAX_ID_INVALID_MESSAGE);
    }
  }

  return { invalidFields, missingFields, errorMessages };
}
