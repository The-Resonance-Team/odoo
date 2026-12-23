/**
 * Pure decisions of the ECPay checkout interactions.
 *
 * l10n_tw_edi_ecpay_website_sale/static/src/js/edi_invoicing_info.js and
 * static/src/js/address.js. The Owl components, DOM reads and writes, RPC
 * calls, dialogs and translations stay with the caller; the English `_t`
 * sources are returned untranslated.
 */

/** edi_invoicing_info.js:126, :178. */
export const LOVE_CODE_REGEX = /^([xX]{1}[0-9]{2,6}|[0-9]{3,7})$/;

/** edi_invoicing_info.js:147, :171. */
export const MOBILE_BARCODE_REGEX = /^\/[0-9a-zA-Z+-.]{7}$/;

/** edi_invoicing_info.js:168. */
export const CITIZEN_CERTIFICATE_REGEX = /^[A-Z]{2}[0-9]{14}$/;

/** The interaction state (edi_invoicing_info.js:77-97), without the DOM. */
export interface InvoicingInfoInteractionState {
  readonly showLoveCode: boolean;
  readonly showCarrierType: boolean;
  readonly showCarrier: boolean;
  readonly showCarrier2: boolean;
  readonly showValidateLoveCode: boolean;
  readonly showValidateCarrierNumber: boolean;
  readonly showReenterCarrierNumber: boolean;
  readonly showReenterLoveCode: boolean;
  readonly carrierNumberReadonly: boolean;
  readonly loveCodeReadonly: boolean;
  readonly validateCarrierNumberDisabled: boolean;
  readonly validateLoveCodeDisabled: boolean;
  readonly carrierNumberPlaceholder: string;
  readonly carrierNumberPlaceholder2: string;
  readonly validCarrierNumber: boolean;
  readonly validLoveCode: boolean;
}

/** edi_invoicing_info.js:77-97: every flag false, every placeholder empty. */
function initialState(): InvoicingInfoInteractionState {
  return {
    showLoveCode: false,
    showCarrierType: false,
    showCarrier: false,
    showCarrier2: false,
    showValidateLoveCode: false,
    showValidateCarrierNumber: false,
    showReenterCarrierNumber: false,
    showReenterLoveCode: false,
    carrierNumberReadonly: false,
    loveCodeReadonly: false,
    validateCarrierNumberDisabled: false,
    validateLoveCodeDisabled: false,
    carrierNumberPlaceholder: '',
    carrierNumberPlaceholder2: '',
    validCarrierNumber: false,
    validLoveCode: false,
  };
}

export interface InvoicingInfoSetupInput {
  readonly methodPresent: boolean;
  readonly loveCodeVisible: boolean;
  readonly carrierTypeVisible: boolean;
  readonly carrierNumberVisible: boolean;
  readonly carrierNumber2Visible: boolean;
  readonly carrierTypeValue: string;
}

/**
 * edi_invoicing_info.js:77-111 `setup`: the flags start false; when the ECPay
 * method block is rendered, the four visibility flags and the love-code
 * validate button copy the server-rendered visibility, and carrier type "3"
 * shows the carrier validate button.
 */
export function setupInvoicingInfoState(
  input: InvoicingInfoSetupInput,
): InvoicingInfoInteractionState {
  const state = initialState();
  if (!input.methodPresent) {
    return state;
  }
  return {
    ...state,
    showLoveCode: input.loveCodeVisible,
    showCarrierType: input.carrierTypeVisible,
    showCarrier: input.carrierNumberVisible,
    showCarrier2: input.carrierNumber2Visible,
    showValidateLoveCode: input.loveCodeVisible,
    showValidateCarrierNumber: input.carrierTypeValue === '3',
  };
}

/**
 * edi_invoicing_info.js:120-129 `onChangeDonateCheckbox`: the checkbox drives
 * the love-code block and hides the carrier block; the love-code validate
 * button follows the regex and the already-valid flag.
 */
export function onDonateCheckboxChange(
  state: InvoicingInfoInteractionState,
  isChecked: boolean,
  loveCodeValue: string,
): InvoicingInfoInteractionState {
  return {
    ...state,
    showLoveCode: isChecked,
    showValidateLoveCode: isChecked && !state.validLoveCode,
    showReenterLoveCode: isChecked && state.validLoveCode,
    validateLoveCodeDisabled: !LOVE_CODE_REGEX.test(loveCodeValue),
    showCarrierType: !isChecked,
  };
}

/**
 * edi_invoicing_info.js:131-163 `onChangeCarrierType`: type "2" only shows
 * the number input, type "3" shows the validate or re-enter button depending
 * on the already-valid flag and enables validate by the barcode regex,
 * types "4"/"5" show both number inputs. The number input becomes editable
 * and the valid flag resets.
 */
export function onCarrierTypeChange(
  state: InvoicingInfoInteractionState,
  carrierType: string,
  carrierNumberValue: string,
): InvoicingInfoInteractionState {
  const next = { ...state, carrierNumberReadonly: false, validCarrierNumber: false };
  if (carrierType === '2') {
    return {
      ...next,
      carrierNumberPlaceholder: 'Example: TP03000001234567',
      showCarrier: true,
      showCarrier2: false,
      showValidateCarrierNumber: false,
      showReenterCarrierNumber: false,
    };
  }
  if (carrierType === '3') {
    return {
      ...next,
      carrierNumberPlaceholder: 'Example: /ABCD123',
      showCarrier: true,
      showCarrier2: false,
      showValidateCarrierNumber: !state.validCarrierNumber,
      showReenterCarrierNumber: state.validCarrierNumber,
      validateCarrierNumberDisabled: !MOBILE_BARCODE_REGEX.test(carrierNumberValue),
    };
  }
  if (carrierType === '4' || carrierType === '5') {
    return {
      ...next,
      carrierNumberPlaceholder: 'Card hidden code',
      carrierNumberPlaceholder2: 'Card visible code',
      showCarrier: true,
      showCarrier2: true,
      showValidateCarrierNumber: false,
      showReenterCarrierNumber: false,
    };
  }
  return {
    ...next,
    showCarrier: false,
    showCarrier2: false,
    showValidateCarrierNumber: false,
    showReenterCarrierNumber: false,
  };
}

/**
 * edi_invoicing_info.js:165-174 `onInputCarrierNumber`: type "2" sets the
 * valid flag from the certificate regex, type "3" enables validate from the
 * barcode regex; other types change nothing.
 */
export function onCarrierNumberInput(
  state: InvoicingInfoInteractionState,
  carrierType: string,
  value: string,
): InvoicingInfoInteractionState {
  if (carrierType === '2') {
    return { ...state, validCarrierNumber: CITIZEN_CERTIFICATE_REGEX.test(value) };
  }
  if (carrierType === '3') {
    return { ...state, validateCarrierNumberDisabled: !MOBILE_BARCODE_REGEX.test(value) };
  }
  return state;
}

/**
 * edi_invoicing_info.js:176-180 `onInputLoveCode`: typing resets the valid
 * flag and enables validate from the love-code regex.
 */
export function onLoveCodeInput(
  state: InvoicingInfoInteractionState,
  value: string,
): InvoicingInfoInteractionState {
  return {
    ...state,
    validLoveCode: false,
    validateLoveCodeDisabled: !LOVE_CODE_REGEX.test(value),
  };
}

/**
 * edi_invoicing_info.js:233-238 `setCarrierNumberValidity`: a valid number
 * shows re-enter instead of validate and makes the input readonly.
 */
export function setCarrierNumberValidity(
  state: InvoicingInfoInteractionState,
  validity: boolean,
): InvoicingInfoInteractionState {
  return {
    ...state,
    validCarrierNumber: validity,
    showValidateCarrierNumber: !validity,
    showReenterCarrierNumber: validity,
    carrierNumberReadonly: validity,
  };
}

/**
 * edi_invoicing_info.js:240-245 `setLoveCodeValidity`: a valid love code
 * shows re-enter instead of validate and makes the input readonly.
 */
export function setLoveCodeValidity(
  state: InvoicingInfoInteractionState,
  validity: boolean,
): InvoicingInfoInteractionState {
  return {
    ...state,
    validLoveCode: validity,
    showValidateLoveCode: !validity,
    showReenterLoveCode: validity,
    loveCodeReadonly: validity,
  };
}

/**
 * address.js:16-25 `_onChangeCompanyName`: the paper-format select is hidden
 * while a company name is typed and shown again when it is cleared; when the
 * field is not rendered, nothing happens.
 */
export function requirePaperFormatFieldVisible(
  fieldPresent: boolean,
  companyName: string,
): boolean {
  return fieldPresent && !companyName;
}
