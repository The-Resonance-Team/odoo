import { describe, expect, test } from 'bun:test';

import {
  CITIZEN_CERTIFICATE_REGEX,
  LOVE_CODE_REGEX,
  MOBILE_BARCODE_REGEX,
  onCarrierNumberInput,
  onCarrierTypeChange,
  onDonateCheckboxChange,
  onLoveCodeInput,
  requirePaperFormatFieldVisible,
  setCarrierNumberValidity,
  setLoveCodeValidity,
  setupInvoicingInfoState,
  type InvoicingInfoSetupInput,
} from '@odoo/addon-l10n-tw-edi-ecpay-website-sale';

function setup(overrides: Partial<InvoicingInfoSetupInput> = {}) {
  return setupInvoicingInfoState({
    methodPresent: true,
    loveCodeVisible: false,
    carrierTypeVisible: true,
    carrierNumberVisible: true,
    carrierNumber2Visible: false,
    carrierTypeValue: '1',
    ...overrides,
  });
}

describe('carrier input regexes', () => {
  test('love code is 3-7 digits or X/x plus 2-6 digits', () => {
    expect(LOVE_CODE_REGEX.test('123')).toBe(true);
    expect(LOVE_CODE_REGEX.test('1234567')).toBe(true);
    expect(LOVE_CODE_REGEX.test('X12')).toBe(true);
    expect(LOVE_CODE_REGEX.test('x123456')).toBe(true);
    expect(LOVE_CODE_REGEX.test('12')).toBe(false);
    expect(LOVE_CODE_REGEX.test('12345678')).toBe(false);
  });

  test('mobile barcode is a slash plus 7 allowed characters', () => {
    expect(MOBILE_BARCODE_REGEX.test('/1234567')).toBe(true);
    expect(MOBILE_BARCODE_REGEX.test('/ABCD+-.')).toBe(true);
    expect(MOBILE_BARCODE_REGEX.test('1234567')).toBe(false);
    expect(MOBILE_BARCODE_REGEX.test('/123456')).toBe(false);
  });

  test('citizen certificate is 2 capitals and 14 digits', () => {
    expect(CITIZEN_CERTIFICATE_REGEX.test('TP03000001234567')).toBe(true);
    expect(CITIZEN_CERTIFICATE_REGEX.test('tp03000001234567')).toBe(false);
    expect(CITIZEN_CERTIFICATE_REGEX.test('TP0300000123456')).toBe(false);
  });
});

describe('setupInvoicingInfoState', () => {
  test('without the method block nothing is shown', () => {
    const state = setupInvoicingInfoState({
      methodPresent: false,
      loveCodeVisible: true,
      carrierTypeVisible: true,
      carrierNumberVisible: true,
      carrierNumber2Visible: true,
      carrierTypeValue: '3',
    });
    expect(state.showLoveCode).toBe(false);
    expect(state.showCarrierType).toBe(false);
    expect(state.showCarrier).toBe(false);
    expect(state.showCarrier2).toBe(false);
    expect(state.showValidateLoveCode).toBe(false);
    expect(state.showValidateCarrierNumber).toBe(false);
  });

  test('the rendered visibility is copied and type 3 shows validate', () => {
    const state = setup({
      loveCodeVisible: true,
      carrierNumber2Visible: true,
      carrierTypeValue: '3',
    });
    expect(state.showLoveCode).toBe(true);
    expect(state.showValidateLoveCode).toBe(true);
    expect(state.showCarrier2).toBe(true);
    expect(state.showValidateCarrierNumber).toBe(true);
  });
});

describe('onDonateCheckboxChange', () => {
  test('checking shows the love code block and hides the carrier block', () => {
    const state = onDonateCheckboxChange(setup(), true, '123');
    expect(state.showLoveCode).toBe(true);
    expect(state.showCarrierType).toBe(false);
    expect(state.showValidateLoveCode).toBe(true);
    expect(state.showReenterLoveCode).toBe(false);
    expect(state.validateLoveCodeDisabled).toBe(false);
  });

  test('an already valid love code shows re-enter instead of validate', () => {
    const valid = setLoveCodeValidity(setup(), true);
    const state = onDonateCheckboxChange(valid, true, '123');
    expect(state.showValidateLoveCode).toBe(false);
    expect(state.showReenterLoveCode).toBe(true);
  });

  test('an invalid love code disables validate', () => {
    expect(onDonateCheckboxChange(setup(), true, '12').validateLoveCodeDisabled).toBe(true);
  });

  test('unchecking shows the carrier block again', () => {
    expect(onDonateCheckboxChange(setup(), false, '').showCarrierType).toBe(true);
  });
});

describe('onCarrierTypeChange', () => {
  test('easycard shows both numbers and their placeholders', () => {
    const state = onCarrierTypeChange(setup(), '4', '');
    expect(state.showCarrier).toBe(true);
    expect(state.showCarrier2).toBe(true);
    expect(state.carrierNumberPlaceholder).toBe('Card hidden code');
    expect(state.carrierNumberPlaceholder2).toBe('Card visible code');
    expect(state.showValidateCarrierNumber).toBe(false);
    expect(state.carrierNumberReadonly).toBe(false);
    expect(state.validCarrierNumber).toBe(false);
  });

  test('mobile barcode shows validate when not yet valid and re-enter when valid', () => {
    const notValid = onCarrierTypeChange(setup(), '3', '');
    expect(notValid.showValidateCarrierNumber).toBe(true);
    expect(notValid.showReenterCarrierNumber).toBe(false);
    expect(notValid.validateCarrierNumberDisabled).toBe(true);
    expect(notValid.carrierNumberPlaceholder).toBe('Example: /ABCD123');

    const valid = onCarrierTypeChange(setCarrierNumberValidity(setup(), true), '3', '/1234567');
    expect(valid.showValidateCarrierNumber).toBe(false);
    expect(valid.showReenterCarrierNumber).toBe(true);
    expect(valid.validateCarrierNumberDisabled).toBe(false);
  });

  test('certificate shows one number with its placeholder', () => {
    const state = onCarrierTypeChange(setup(), '2', '');
    expect(state.showCarrier).toBe(true);
    expect(state.showCarrier2).toBe(false);
    expect(state.carrierNumberPlaceholder).toBe('Example: TP03000001234567');
  });

  test('member account hides both numbers', () => {
    const state = onCarrierTypeChange(setup(), '1', '');
    expect(state.showCarrier).toBe(false);
    expect(state.showCarrier2).toBe(false);
    expect(state.showValidateCarrierNumber).toBe(false);
    expect(state.showReenterCarrierNumber).toBe(false);
  });
});

describe('onCarrierNumberInput', () => {
  test('certificate format sets the valid flag', () => {
    expect(onCarrierNumberInput(setup(), '2', 'TP03000001234567').validCarrierNumber).toBe(true);
    expect(onCarrierNumberInput(setup(), '2', 'TP0300000123456').validCarrierNumber).toBe(false);
  });

  test('mobile barcode format enables validate', () => {
    expect(onCarrierNumberInput(setup(), '3', '/1234567').validateCarrierNumberDisabled).toBe(
      false,
    );
    expect(onCarrierNumberInput(setup(), '3', '/123456').validateCarrierNumberDisabled).toBe(true);
  });

  test('other types change nothing', () => {
    const state = setup();
    expect(onCarrierNumberInput(state, '1', 'anything')).toBe(state);
  });
});

describe('onLoveCodeInput', () => {
  test('typing resets validity and enables validate by the regex', () => {
    const state = onLoveCodeInput(setLoveCodeValidity(setup(), true), '123');
    expect(state.validLoveCode).toBe(false);
    expect(state.validateLoveCodeDisabled).toBe(false);
    expect(onLoveCodeInput(setup(), '12').validateLoveCodeDisabled).toBe(true);
  });
});

describe('setCarrierNumberValidity and setLoveCodeValidity', () => {
  test('a valid value flips to re-enter and readonly', () => {
    const carrier = setCarrierNumberValidity(setup(), true);
    expect(carrier.validCarrierNumber).toBe(true);
    expect(carrier.showValidateCarrierNumber).toBe(false);
    expect(carrier.showReenterCarrierNumber).toBe(true);
    expect(carrier.carrierNumberReadonly).toBe(true);

    const love = setLoveCodeValidity(setup(), true);
    expect(love.validLoveCode).toBe(true);
    expect(love.showValidateLoveCode).toBe(false);
    expect(love.showReenterLoveCode).toBe(true);
    expect(love.loveCodeReadonly).toBe(true);
  });

  test('an invalid value flips back to validate and editable', () => {
    const carrier = setCarrierNumberValidity(setCarrierNumberValidity(setup(), true), false);
    expect(carrier.showValidateCarrierNumber).toBe(true);
    expect(carrier.showReenterCarrierNumber).toBe(false);
    expect(carrier.carrierNumberReadonly).toBe(false);
  });
});

describe('requirePaperFormatFieldVisible', () => {
  test('the field is hidden while a company name is typed', () => {
    expect(requirePaperFormatFieldVisible(true, '')).toBe(true);
    expect(requirePaperFormatFieldVisible(true, 'Test Company')).toBe(false);
  });

  test('without the rendered field nothing happens', () => {
    expect(requirePaperFormatFieldVisible(false, '')).toBe(false);
  });
});
