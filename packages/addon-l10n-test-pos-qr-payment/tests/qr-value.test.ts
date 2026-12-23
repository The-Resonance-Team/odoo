import { describe, expect, test } from 'bun:test';

import { crc16 } from '@odoo/addon-account-qr-code-emv';
import {
  buildPosQrCodeValue,
  PosQrError,
  posQrCheckError,
  posQrEligibilityError,
  qrGenerationErrorMessage,
  qrMethodName,
  POS_QR_SCENARIOS,
  type PosQrBuildInput,
  type PosQrScenario,
} from '@odoo/addon-l10n-test-pos-qr-payment';

// Ported from odoo-old/addons/account/models/res_partner_bank.py:185-241
// (Odoo 20 @ 67611077d3ee). The scenarios supply the l10n_test_pos_qr_payment
// field values; expected payloads are derived from the country builders the
// addon exercises (docs/diff/l10n-test-pos-qr-payment.md).

function scenario(id: string): PosQrScenario {
  const found = POS_QR_SCENARIOS.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`no scenario ${id}`);
  return found;
}

function build(input: PosQrScenario): ReturnType<typeof buildPosQrCodeValue> {
  const { request } = input;
  return buildPosQrCodeValue({ ...request, qrMethod: request.qrCodeMethod ?? '' });
}

function buildInput(overrides: Partial<PosQrBuildInput> = {}): PosQrBuildInput {
  const { request } = scenario('test_02_pos_order_with_emv_qr_payment');
  return { ...request, qrMethod: request.qrCodeMethod ?? '', ...overrides };
}

describe('SEPA Credit Transfer payload (getSepaQrVals)', () => {
  test('the 12 lines of a Belgian IBAN payment', () => {
    const result = build(scenario('test_02_pos_order_with_sepa_qr_payment'));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.split('\n')).toEqual([
      'BCD',
      '002',
      '1',
      'SCT',
      '',
      'company_1_data',
      'BE15001559627230',
      'EUR48.00',
      '',
      '',
      'Order 00042',
      '',
    ]);
  });

  test('a non SEPA IBAN is an eligibility error', () => {
    const input = buildInput({
      ...scenario('test_01_pos_order_with_sepa_qr_payment_fail').request,
      qrMethod: 'sct_qr',
    });
    expect(posQrEligibilityError(input)).toBe(
      "Can't generate a SEPA QR code with a non SEPA iban.",
    );
    expect(posQrCheckError(input)).toBeNull();
  });
});

describe('Swiss QR-bill payload (buildSwissQrValues)', () => {
  test('the SPC lines of a Swiss payment with a Swiss customer', () => {
    const result = build(scenario('test_02_pos_order_with_swiss_qr_payment'));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const lines = result.value.split('\n');
    expect(lines).toHaveLength(31);
    expect(lines.slice(0, 11)).toEqual([
      'SPC',
      '0200',
      '1',
      'CH1538815158384538437',
      'S',
      'company_1_data',
      'Crab street',
      '11',
      '4242',
      'Crab City',
      'CH',
    ]);
    expect(lines.slice(18, 22)).toEqual(['48.00', 'CHF', 'S', 'AAA Partner Swiss']);
    expect(lines.slice(27)).toEqual(['NON', '', 'Order 00042', 'EPD']);
  });

  test('a debtor outside Switzerland is rejected', () => {
    const input = buildInput({
      ...scenario('test_01_pos_order_with_swiss_qr_payment_fail').request,
      qrMethod: 'ch_qr',
    });
    expect(posQrEligibilityError(input)).toBeNull();
    expect(posQrCheckError(input)).toBe(
      "The debtor partner's address isn't located in Switzerland.",
    );
  });
});

describe('Pix payload (brQrVals)', () => {
  test('the Brazilian EMV fields and a valid CRC', () => {
    const result = build(scenario('test_02_pos_order_with_pix_qr_payment'));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toContain(
      '26580014br.gov.bcb.pix013671d6c6e1-64ea-4a11-9560-a10870c40ca2',
    );
    expect(result.value).toContain('5303986');
    expect(result.value).toContain('540548.00');
    expect(result.value).toContain('5912COMPANY1DATA');
    expect(result.value).toContain('6002BR');
    expect(result.value).toContain('62140510Order00042');
    const body = result.value.slice(0, -4);
    const crc = crc16(new TextEncoder().encode(body)).toString(16).padStart(4, '0').toUpperCase();
    expect(result.value.slice(-4)).toBe(crc);
  });

  test('a missing Pix key type is a check error', () => {
    const input = buildInput({
      ...scenario('test_01_pos_order_with_pix_qr_payment_fail').request,
      qrMethod: 'emv_qr',
    });
    expect(posQrEligibilityError(input)).toBeNull();
    expect(posQrCheckError(input)).toBe(
      'To generate a Pix code the account identifier type for 123456789012345678 must be Email Address, Mobile Number, CPF/CNPJ (BR) or Random Key (BR).',
    );
  });
});

describe('EMV country dispatch', () => {
  test('a country no localization claims gets the base message', () => {
    const input = buildInput({
      bank: { ...buildInput().bank, countryCode: 'US' },
      companyCountryCode: 'US',
    });
    expect(posQrEligibilityError(input)).toBe(
      'No EMV QR Code is available for the country of the account 123-123456-123.',
    );
  });

  test('the FPS proxy type is checked before the base fields', () => {
    const input = buildInput({
      ...scenario('test_01_pos_order_with_fps_qr_payment_fail').request,
      qrMethod: 'emv_qr',
    });
    expect(posQrEligibilityError(input)).toBeNull();
    expect(posQrCheckError(input)).toBe(
      'The FPS Type must be either ID, Mobile or Email to generate a FPS QR code.',
    );
  });
});

describe('method labels and messages', () => {
  test('each method uses its localized label', () => {
    expect(qrMethodName('sct_qr', 'BE')).toBe('SEPA Credit Transfer QR');
    expect(qrMethodName('ch_qr', 'CH')).toBe('Swiss QR bill');
    expect(qrMethodName('emv_qr', 'HK')).toBe('FPS QR Code');
    expect(qrMethodName('emv_qr', 'BR')).toBe('Pix QR Code');
    expect(qrMethodName('emv_qr', 'US')).toBe('EMV Merchant-Presented QR-code');
    expect(qrMethodName('other', 'US')).toBe('other');
  });

  test('the UserError prefix matches _build_qr_code_vals', () => {
    expect(
      qrGenerationErrorMessage({ qrMethod: 'emv_qr', companyCountryCode: 'HK', error: 'E' }),
    ).toBe(
      "The following error prevented 'FPS QR Code' QR-code to be generated though it was detected as eligible: E",
    );
  });

  test('an unknown method throws like the method-name lookup', () => {
    expect(() => buildPosQrCodeValue(buildInput({ qrMethod: 'nope' }))).toThrow(PosQrError);
  });
});
