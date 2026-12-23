/**
 * ECPay carrier/donation popup behavior.
 *
 * l10n_tw_edi_ecpay_pos/static/src/app/components/popups/ecpay_info_popup.js.
 * The Owl component, dialogs and RPC calls stay with the caller: these
 * functions decide the initial state, visibility, placeholders and the
 * validated payload. English source strings are returned; translations are
 * out of scope.
 */

/** ecpay_info_popup.js:8-14. */
export const CARRIER_TYPES = {
  MEMBER_ACCOUNT: '1',
  CITIZEN_DIGITAL_CERTIFICATE: '2',
  MOBILE_BARCODE: '3',
  EASYCARD: '4',
  IPASS: '5',
} as const;

export type CarrierType = (typeof CARRIER_TYPES)[keyof typeof CARRIER_TYPES];

/** ecpay_info_popup.js:15-19. */
export const CARRIERS_REQUIRE_NUMBER: readonly string[] = ['2', '3', '4', '5'];
export const SMART_CARD_CARRIERS: readonly string[] = ['4', '5'];
export const CARRIER_TYPE_REGEX = /^[A-Z]{2}[0-9]{14}$/;
export const MOBILE_BARCODE_REGEX = /^\/[0-9a-zA-Z+-.]{7}$/;
export const LOVE_CODE_REGEX = /^([xX]{1}[0-9]{2,6}|[0-9]{3,7})$/;

/**
 * pos_order.py:19-28 `l10n_tw_edi_carrier_type` selection, and
 * ecpay_info_popup.js:46-54 `carrierTypes`, which labels type 1 differently
 * ("Member Account" instead of "ECpay e-invoice carrier").
 */
export const CARRIER_TYPE_SELECTION = [
  ['1', 'ECpay e-invoice carrier'],
  ['2', 'Citizen Digital Certificate'],
  ['3', 'Mobile Barcode'],
  ['4', 'EasyCard'],
  ['5', 'iPass'],
] as const;

export const CARRIER_TYPE_POPUP_LABELS: Readonly<Record<CarrierType, string>> = {
  '1': 'Member Account',
  '2': 'Citizen Digital Certificate',
  '3': 'Mobile Barcode',
  '4': 'EasyCard',
  '5': 'iPass',
};

/** The popup state (ecpay_info_popup.js:34-43), without the UI-only loading flag. */
export interface EcpayInfoState {
  readonly isDonate: boolean;
  readonly loveCode: string;
  readonly carrierType: string;
  readonly carrierNumber: string;
  readonly carrierNumber2: string;
  readonly validCarrierNumber: boolean;
  readonly validLoveCode: boolean;
}

/** The stored order values the popup initializes from (pos_order.py:17-30). */
export interface EcpayOrderCarrierFields {
  readonly loveCode?: string | false | null;
  readonly carrierType?: string | false | null;
  readonly carrierNumber?: string | false | null;
  readonly carrierNumber2?: string | false | null;
}

/**
 * ecpay_info_popup.js:29-44 `setup`: a love code means donation mode, the
 * carrier type defaults to "1", empty strings replace Odoo's False, and both
 * "already validated" flags start false.
 */
export function carrierStateFromOrder(order: EcpayOrderCarrierFields): EcpayInfoState {
  return {
    isDonate: Boolean(order.loveCode),
    loveCode: order.loveCode || '',
    carrierType: order.carrierType || CARRIER_TYPES.MEMBER_ACCOUNT,
    carrierNumber: order.carrierNumber || '',
    carrierNumber2: order.carrierNumber2 || '',
    validCarrierNumber: false,
    validLoveCode: false,
  };
}

/** ecpay_info_popup.js:56-58 `showCarrierType`. */
export function showCarrierType(isDonate: boolean): boolean {
  return !isDonate;
}

/** ecpay_info_popup.js:60-62 `showCarrierNumber`. */
export function showCarrierNumber(carrierType: string): boolean {
  return CARRIERS_REQUIRE_NUMBER.includes(carrierType);
}

/** ecpay_info_popup.js:64-66 `showCarrierNumber2`. */
export function showCarrierNumber2(carrierType: string): boolean {
  return SMART_CARD_CARRIERS.includes(carrierType);
}

/** ecpay_info_popup.js:68-75 `showValidateCarrierNumber`. */
export function showValidateCarrierNumber(state: EcpayInfoState): boolean {
  return (
    !state.isDonate &&
    state.carrierType === CARRIER_TYPES.MOBILE_BARCODE &&
    MOBILE_BARCODE_REGEX.test(state.carrierNumber.trim()) &&
    !state.validCarrierNumber
  );
}

/** ecpay_info_popup.js:77-83 `showValidateLoveCode`. */
export function showValidateLoveCode(state: EcpayInfoState): boolean {
  return state.isDonate && LOVE_CODE_REGEX.test(state.loveCode.trim()) && !state.validLoveCode;
}

/** ecpay_info_popup.js:85-91 `showReEnterCarrierNumber`. */
export function showReEnterCarrierNumber(state: EcpayInfoState): boolean {
  return (
    !state.isDonate &&
    state.carrierType === CARRIER_TYPES.MOBILE_BARCODE &&
    state.validCarrierNumber
  );
}

/** ecpay_info_popup.js:93-95 `showReEnterLoveCode`. */
export function showReEnterLoveCode(state: EcpayInfoState): boolean {
  return state.isDonate && state.validLoveCode;
}

/**
 * ecpay_info_popup.js:97-109 `carrierNumberPlaceholder`: Odoo's `False`
 * (no placeholder) is null here. The `_t` translations are not ported.
 */
export function carrierNumberPlaceholder(carrierType: string): string | null {
  if (carrierType === CARRIER_TYPES.CITIZEN_DIGITAL_CERTIFICATE) {
    return '2 capital letters following 14 digits';
  }
  if (carrierType === CARRIER_TYPES.MOBILE_BARCODE) {
    return '/ following 7 alphanumeric or +-. string';
  }
  if (SMART_CARD_CARRIERS.includes(carrierType)) {
    return 'Card hidden code';
  }
  return null;
}

/** The payload `confirm()` hands to `getPayload` (ecpay_info_popup.js:205-216). */
export interface EcpayInfoPayload {
  loveCode?: string;
  carrierType?: string;
  carrierNumber?: string;
  carrierNumber2?: string;
}

export interface EcpayInfoValidation {
  readonly valid: boolean;
  readonly message: string;
  readonly data: EcpayInfoPayload;
}

/**
 * ecpay_info_popup.js:150-217 `_validateData`: the first failing rule wins,
 * in Odoo's order (donation rules, certificate format, mobile barcode format,
 * mobile barcode validation, smart-card numbers). A valid result carries the
 * payload the popup would return; the error strings are Odoo's English
 * sources.
 */
export function validateCarrierInfo(state: EcpayInfoState): EcpayInfoValidation {
  const carrierNumber = state.carrierNumber.trim();
  const carrierNumber2 = state.carrierNumber2.trim();
  const loveCode = state.loveCode.trim();
  const invalid = (message: string): EcpayInfoValidation => ({ valid: false, message, data: {} });

  if (state.isDonate) {
    if (!loveCode) {
      return invalid('Please enter a love code');
    }
    if (!LOVE_CODE_REGEX.test(loveCode)) {
      return invalid('Please enter a valid love code (3-7 digits)');
    }
    if (!state.validLoveCode) {
      return invalid('Please validate the love code before continuing');
    }
  }

  if (
    !state.isDonate &&
    state.carrierType === CARRIER_TYPES.CITIZEN_DIGITAL_CERTIFICATE &&
    !CARRIER_TYPE_REGEX.test(carrierNumber)
  ) {
    return invalid('Please enter a valid carrier number (2 capital letters followed by 14 digits)');
  }

  if (
    !state.isDonate &&
    state.carrierType === CARRIER_TYPES.MOBILE_BARCODE &&
    !MOBILE_BARCODE_REGEX.test(carrierNumber)
  ) {
    return invalid(
      'Please enter a valid mobile barcode (/ following 7 alphanumeric or +-. string)',
    );
  }

  if (
    !state.isDonate &&
    state.carrierType === CARRIER_TYPES.MOBILE_BARCODE &&
    !state.validCarrierNumber
  ) {
    return invalid('Please validate the carrier number before continuing');
  }

  if (
    !state.isDonate &&
    SMART_CARD_CARRIERS.includes(state.carrierType) &&
    (!carrierNumber || !carrierNumber2)
  ) {
    return invalid('Please enter carrier number and carrier number 2');
  }

  const data: EcpayInfoPayload = {};
  if (state.isDonate) {
    data.loveCode = loveCode;
  } else {
    data.carrierType = state.carrierType;
    if (showCarrierNumber(state.carrierType)) {
      data.carrierNumber = carrierNumber;
    }
    if (showCarrierNumber2(state.carrierType)) {
      data.carrierNumber2 = carrierNumber2;
    }
  }
  return { valid: true, message: 'Data is valid', data };
}
