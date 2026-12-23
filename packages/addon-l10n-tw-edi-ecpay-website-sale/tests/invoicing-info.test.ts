import { describe, expect, test } from 'bun:test';

import {
  DONATION_CODE_INVALID,
  INVOICING_INFO_POST_URL,
  MOBILE_BARCODE_INVALID,
  STORAGE_CODE_AND_CODE_2_REQUIRED,
  STORAGE_CODE_REQUIRED,
  buildInvoicingInfoRenderContext,
  invoicingInfoFormValues,
  invoicingInfoPageDefaults,
  invoicingInfoWriteValues,
  validateInvoicingInfoForm,
  type InvoicingInfoValidators,
} from '@odoo/addon-l10n-tw-edi-ecpay-website-sale';

const validChecks: InvoicingInfoValidators = {
  isMobileBarcodeValid: () => true,
  isLoveCodeValid: () => true,
};

const cleared = {
  l10n_tw_edi_is_print: false as const,
  l10n_tw_edi_love_code: false as const,
  l10n_tw_edi_carrier_type: false as const,
  l10n_tw_edi_carrier_number: false as const,
  l10n_tw_edi_carrier_number_2: false as const,
};

describe('invoicingInfoPageDefaults', () => {
  test('a love code turns on donation mode', () => {
    expect(invoicingInfoPageDefaults({ loveCode: '123' })).toEqual({
      is_donate: 'on',
      love_code: '123',
      carrier_type: '1',
      carrier_number: false,
      carrier_number_2: false,
    });
  });

  test('stored carrier values are kept and an empty type falls back to "1"', () => {
    expect(
      invoicingInfoPageDefaults({
        carrierType: '4',
        carrierNumber: '123',
        carrierNumber2: '456',
      }),
    ).toEqual({
      is_donate: false,
      love_code: false,
      carrier_type: '4',
      carrier_number: '123',
      carrier_number_2: '456',
    });
    expect(invoicingInfoPageDefaults({ carrierType: '' }).carrier_type).toBe('1');
  });
});

describe('invoicingInfoFormValues', () => {
  test('maps the POST fields to the template names', () => {
    expect(
      invoicingInfoFormValues({
        l10n_tw_edi_love_code: '123',
        l10n_tw_edi_carrier_type: '4',
        l10n_tw_edi_carrier_number: '123',
        l10n_tw_edi_carrier_number_2: '456',
        l10n_tw_edi_is_donate: 'on',
      }),
    ).toEqual({
      love_code: '123',
      carrier_type: '4',
      carrier_number: '123',
      carrier_number_2: '456',
      is_donate: 'on',
    });
  });
});

describe('validateInvoicingInfoForm', () => {
  test('carrier type 2 requires a storage code', () => {
    expect(validateInvoicingInfoForm({ carrier_type: '2' }, validChecks)).toEqual({
      carrier_number: STORAGE_CODE_REQUIRED,
    });
    expect(
      validateInvoicingInfoForm(
        { carrier_type: '2', carrier_number: 'TP03000001234567' },
        validChecks,
      ),
    ).toEqual({});
  });

  test('carrier type 3 asks ECPay even for a missing number', () => {
    const seen: (string | false | undefined)[] = [];
    const validators: InvoicingInfoValidators = {
      ...validChecks,
      isMobileBarcodeValid: (value) => {
        seen.push(value);
        return false;
      },
    };
    expect(validateInvoicingInfoForm({ carrier_type: '3' }, validators)).toEqual({
      carrier_number: MOBILE_BARCODE_INVALID,
    });
    expect(seen).toEqual([undefined]);
  });

  test('carrier types 4 and 5 need both numbers', () => {
    expect(
      validateInvoicingInfoForm({ carrier_type: '4', carrier_number: '123' }, validChecks),
    ).toEqual({ carrier_number: STORAGE_CODE_AND_CODE_2_REQUIRED });
    expect(
      validateInvoicingInfoForm({ carrier_type: '5', carrier_number_2: '456' }, validChecks),
    ).toEqual({ carrier_number: STORAGE_CODE_AND_CODE_2_REQUIRED });
    expect(
      validateInvoicingInfoForm(
        { carrier_type: '4', carrier_number: '123', carrier_number_2: '456' },
        validChecks,
      ),
    ).toEqual({});
  });

  test('donation mode validates the love code', () => {
    const invalid: InvoicingInfoValidators = { ...validChecks, isLoveCodeValid: () => false };
    expect(validateInvoicingInfoForm({ is_donate: 'on', love_code: '12' }, invalid)).toEqual({
      love_code: DONATION_CODE_INVALID,
    });
    expect(validateInvoicingInfoForm({ is_donate: 'on', love_code: '123' }, validChecks)).toEqual(
      {},
    );
  });

  test('each mode checks only its own values', () => {
    let loveCalls = 0;
    let mobileCalls = 0;
    const validators: InvoicingInfoValidators = {
      isMobileBarcodeValid: () => {
        mobileCalls += 1;
        return true;
      },
      isLoveCodeValid: () => {
        loveCalls += 1;
        return true;
      },
    };
    validateInvoicingInfoForm({ carrier_type: '1' }, validators);
    expect(loveCalls).toBe(0);
    expect(mobileCalls).toBe(0);
    validateInvoicingInfoForm({ is_donate: 'on' }, validators);
    expect(loveCalls).toBe(1);
    expect(mobileCalls).toBe(0);
  });
});

describe('invoicingInfoWriteValues', () => {
  test('everything is cleared when the empty choice is submitted', () => {
    expect(invoicingInfoWriteValues({ carrier_type: '0' }, {})).toEqual(cleared);
  });

  test('the B2C easycard tour writes type 4 and both numbers', () => {
    // test_checkout_b2c_carrier: EasyCard, 123, 456.
    expect(
      invoicingInfoWriteValues(
        { carrier_type: '4', carrier_number: '123', carrier_number_2: '456' },
        {},
      ),
    ).toMatchObject({
      l10n_tw_edi_carrier_type: '4',
      l10n_tw_edi_carrier_number: '123',
      l10n_tw_edi_carrier_number_2: '456',
    });
  });

  test('the mobile barcode tour writes type 3 and the barcode', () => {
    // test_checkout_b2c_mobile_barcode: Mobile Barcode, /1234567.
    expect(
      invoicingInfoWriteValues({ carrier_type: '3', carrier_number: '/1234567' }, {}),
    ).toMatchObject({
      l10n_tw_edi_carrier_type: '3',
      l10n_tw_edi_carrier_number: '/1234567',
      l10n_tw_edi_carrier_number_2: false,
    });
  });

  test('the love code tour writes the love code', () => {
    // test_checkout_b2c_love_code: donate, love code 123.
    expect(invoicingInfoWriteValues({ is_donate: 'on', love_code: '123' }, {})).toMatchObject({
      l10n_tw_edi_love_code: '123',
    });
  });

  test('carrier type 1 writes only the type', () => {
    expect(
      invoicingInfoWriteValues({ carrier_type: '1', carrier_number: 'ignored' }, {}),
    ).toMatchObject({
      l10n_tw_edi_carrier_type: '1',
      l10n_tw_edi_carrier_number: false,
      l10n_tw_edi_carrier_number_2: false,
    });
  });

  test('an error keeps the related values cleared', () => {
    expect(
      invoicingInfoWriteValues(
        { carrier_type: '4', carrier_number: '123' },
        { carrier_number: STORAGE_CODE_AND_CODE_2_REQUIRED },
      ),
    ).toMatchObject({
      l10n_tw_edi_carrier_type: false,
      l10n_tw_edi_carrier_number: false,
      l10n_tw_edi_carrier_number_2: false,
    });
    expect(
      invoicingInfoWriteValues(
        { is_donate: 'on', love_code: '12' },
        { love_code: DONATION_CODE_INVALID },
      ),
    ).toMatchObject({ l10n_tw_edi_love_code: false });
  });
});

describe('buildInvoicingInfoRenderContext', () => {
  const selection = [
    ['1', 'ECPay E-Invoice Carrier'],
    ['2', 'Citizen Digital Certificate'],
  ] as const;

  test('prepends the empty choice and defaults errors', () => {
    const defaultValues = invoicingInfoPageDefaults({});
    expect(buildInvoicingInfoRenderContext({ defaultValues, carrierSelection: selection })).toEqual(
      {
        l10n_tw_show_extra_info: true,
        default_vals: defaultValues,
        errors: {},
        carrier_choices: [['0', ''], ...selection],
        post_url: INVOICING_INFO_POST_URL,
      },
    );
  });

  test('keeps the rendered errors', () => {
    const errors = { love_code: DONATION_CODE_INVALID };
    expect(
      buildInvoicingInfoRenderContext({
        defaultValues: {},
        errors,
        carrierSelection: [],
      }).errors,
    ).toEqual(errors);
  });
});
