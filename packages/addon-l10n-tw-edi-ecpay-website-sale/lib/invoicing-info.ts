/**
 * ECPay invoicing-info checkout page: form defaults, validation, the values
 * written to the sale order and the render context.
 *
 * l10n_tw_edi_ecpay_website_sale/controllers/main.py:44-137.
 */

/** controllers/main.py:52. */
export const INVOICING_INFO_POST_URL = '/shop/l10n_tw_invoicing_info/submit';

/** The five POST fields read by the route (controllers/main.py:82-86). */
export interface InvoicingInfoRequest {
  readonly l10n_tw_edi_love_code?: string;
  readonly l10n_tw_edi_carrier_type?: string;
  readonly l10n_tw_edi_carrier_number?: string;
  readonly l10n_tw_edi_carrier_number_2?: string;
  readonly l10n_tw_edi_is_donate?: string;
}

/**
 * The `default_vals` dictionary shared by the GET and POST renderings
 * (controllers/main.py:64-70 and :81-87), keyed as the template reads it.
 */
export interface InvoicingInfoDefaultValues {
  readonly love_code?: string | false;
  readonly carrier_type?: string | false;
  readonly carrier_number?: string | false;
  readonly carrier_number_2?: string | false;
  readonly is_donate?: string | false;
}

/** The sale order values the GET defaults read. */
export interface InvoicingInfoOrderValues {
  readonly loveCode?: string | false;
  readonly carrierType?: string | false;
  readonly carrierNumber?: string | false;
  readonly carrierNumber2?: string | false;
}

/**
 * controllers/main.py:64-70: donation mode when a love code is set, the
 * stored values, and carrier type "1" when none is stored (the empty string
 * also falls back, as in Python).
 */
export function invoicingInfoPageDefaults(
  order: InvoicingInfoOrderValues,
): InvoicingInfoDefaultValues {
  return {
    is_donate: order.loveCode ? 'on' : false,
    love_code: order.loveCode ?? false,
    carrier_type: order.carrierType || '1',
    carrier_number: order.carrierNumber ?? false,
    carrier_number_2: order.carrierNumber2 ?? false,
  };
}

/**
 * controllers/main.py:81-87: `kw.get(...)` for the five POST fields; an
 * absent field stays undefined (Python's None).
 */
export function invoicingInfoFormValues(request: InvoicingInfoRequest): InvoicingInfoDefaultValues {
  return {
    love_code: request.l10n_tw_edi_love_code,
    carrier_type: request.l10n_tw_edi_carrier_type,
    carrier_number: request.l10n_tw_edi_carrier_number,
    carrier_number_2: request.l10n_tw_edi_carrier_number_2,
    is_donate: request.l10n_tw_edi_is_donate,
  };
}

/** Odoo's error dictionary keys (controllers/main.py:90-97). */
export interface InvoicingInfoErrors {
  readonly carrier_number?: string;
  readonly love_code?: string;
}

/** controllers/main.py:90. */
export const STORAGE_CODE_REQUIRED = 'Please enter the storage code';
/** controllers/main.py:93. */
export const MOBILE_BARCODE_INVALID = 'Mobile Barcode is invalid';
/** controllers/main.py:95. */
export const STORAGE_CODE_AND_CODE_2_REQUIRED = 'Please enter the storage code and storage code 2';
/** controllers/main.py:97. */
export const DONATION_CODE_INVALID = 'Donation Code is invalid';

/** The two ECPay checks the POST validation can call. */
export interface InvoicingInfoValidators {
  readonly isMobileBarcodeValid: (carrierNumber: string | false | undefined) => boolean;
  readonly isLoveCodeValid: (loveCode: string | false | undefined) => boolean;
}

/**
 * controllers/main.py:88-97: not donating validates the carrier (type "2"
 * needs a number, type "3" must pass the ECPay barcode check, types "4"/"5"
 * need both numbers); donating validates the love code. The barcode check is
 * called even for a missing number, as Odoo does.
 */
export function validateInvoicingInfoForm(
  values: InvoicingInfoDefaultValues,
  validators: InvoicingInfoValidators,
): InvoicingInfoErrors {
  const errors: { carrier_number?: string; love_code?: string } = {};
  if (values.is_donate !== 'on') {
    if (values.carrier_type === '2' && !values.carrier_number) {
      errors.carrier_number = STORAGE_CODE_REQUIRED;
    }
    if (values.carrier_type === '3' && !validators.isMobileBarcodeValid(values.carrier_number)) {
      errors.carrier_number = MOBILE_BARCODE_INVALID;
    }
    if (
      (values.carrier_type === '4' || values.carrier_type === '5') &&
      (!values.carrier_number || !values.carrier_number_2)
    ) {
      errors.carrier_number = STORAGE_CODE_AND_CODE_2_REQUIRED;
    }
  } else if (!validators.isLoveCodeValid(values.love_code)) {
    errors.love_code = DONATION_CODE_INVALID;
  }
  return errors;
}

/** The sale order fields the route writes (controllers/main.py:99-105). */
export interface InvoicingInfoWriteValues {
  readonly l10n_tw_edi_is_print: false;
  readonly l10n_tw_edi_love_code: string | false;
  readonly l10n_tw_edi_carrier_type: string | false;
  readonly l10n_tw_edi_carrier_number: string | false;
  readonly l10n_tw_edi_carrier_number_2: string | false;
}

/**
 * controllers/main.py:99-124: every ECPay field starts cleared. A donation
 * without a love-code error writes the love code; otherwise, without a
 * carrier error, the carrier type (except the empty choice "0"), the number
 * for types "2".."5" and the second number for types "4"/"5" are written.
 *
 * Odoo writes `dict.get` results, so a missing value is None; it is
 * normalized to false here, which stores the same empty Char.
 */
export function invoicingInfoWriteValues(
  values: InvoicingInfoDefaultValues,
  errors: InvoicingInfoErrors,
): InvoicingInfoWriteValues {
  const write = {
    l10n_tw_edi_is_print: false as const,
    l10n_tw_edi_love_code: false as string | false,
    l10n_tw_edi_carrier_type: false as string | false,
    l10n_tw_edi_carrier_number: false as string | false,
    l10n_tw_edi_carrier_number_2: false as string | false,
  };

  const isDonate = values.is_donate === 'on';
  if (isDonate && !errors.love_code) {
    write.l10n_tw_edi_love_code = values.love_code || false;
  }

  if (!isDonate && !errors.carrier_number) {
    const carrierType = values.carrier_type;
    if (carrierType !== '0') {
      write.l10n_tw_edi_carrier_type = carrierType || false;
    }
    if (carrierType === '2' || carrierType === '3' || carrierType === '4' || carrierType === '5') {
      write.l10n_tw_edi_carrier_number = values.carrier_number || false;
    }
    if (carrierType === '4' || carrierType === '5') {
      write.l10n_tw_edi_carrier_number_2 = values.carrier_number_2 || false;
    }
  }

  return write;
}

/** One carrier choice, `[value, label]`. */
export type CarrierChoice = readonly [value: string, label: string];

/** The template variables `_get_render_context` supplies (controllers/main.py:44-54). */
export interface InvoicingInfoRenderContext {
  readonly l10n_tw_show_extra_info: true;
  readonly default_vals: InvoicingInfoDefaultValues;
  readonly errors: InvoicingInfoErrors;
  readonly carrier_choices: readonly CarrierChoice[];
  readonly post_url: string;
}

export interface InvoicingInfoRenderContextInput {
  readonly defaultValues: InvoicingInfoDefaultValues;
  readonly errors?: InvoicingInfoErrors;
  /** `sale.order._fields['l10n_tw_edi_carrier_type'].selection`. */
  readonly carrierSelection: readonly CarrierChoice[];
}

/**
 * controllers/main.py:44-54 `_get_render_context`: the empty choice "0" is
 * prepended to the sale order carrier selection and errors default to {}.
 * `website_sale_order` is the caller's record and is not part of this value.
 */
export function buildInvoicingInfoRenderContext(
  input: InvoicingInfoRenderContextInput,
): InvoicingInfoRenderContext {
  const emptyChoice: CarrierChoice = ['0', ''];
  return {
    l10n_tw_show_extra_info: true,
    default_vals: input.defaultValues,
    errors: input.errors ?? {},
    carrier_choices: [emptyChoice, ...input.carrierSelection],
    post_url: INVOICING_INFO_POST_URL,
  };
}
