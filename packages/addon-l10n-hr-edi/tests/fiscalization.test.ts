import { describe, expect, test } from 'bun:test';

import {
  HR_PROCESS_TYPES,
  checkHrProcessType,
  computeHrProcessType,
  computeHrShowResetToDraftButton,
  getHrFiscalizationNumber,
  hrFiscalUserDomain,
  hrInvoiceReference,
  hrSendAddendumValues,
} from '@odoo/addon-l10n-hr-edi';

describe('Croatian fiscalization number', () => {
  test('extracts the triple from the fiscal sequence name', () => {
    // HR_FORMAT_STR produces CODE-YEAR-SEQ/premises/device.
    expect(getHrFiscalizationNumber('INV-2025-0001/1/1')).toBe('1/1/1');
    expect(getHrFiscalizationNumber('INV-2025-0012/ABC/2')).toBe('12/ABC/2');
  });

  test('drops the leading zeros of the sequence number', () => {
    expect(getHrFiscalizationNumber('INV-2025-0000/1/1')).toBe('0/1/1');
  });

  test('returns null when the name has no triple', () => {
    expect(getHrFiscalizationNumber('INV-2025')).toBeNull();
    expect(getHrFiscalizationNumber('')).toBeNull();
  });

  test('the first numeric triple wins (re.match is lazy from the start)', () => {
    // 2025/00012/1 is the first seq/premises/device shape in the string.
    expect(getHrFiscalizationNumber('INV/2025/00012/1/1')).toBe('2025/00012/1');
  });
});

describe('HR payment reference', () => {
  test('a domestic flow uses HR00 and the digits of the triple', () => {
    expect(
      hrInvoiceReference({
        name: 'INV-2025-0001/1/1',
        companyCountryCode: 'HR',
        partnerCountryCode: 'HR',
      }),
    ).toBe('HR00 111');
  });

  test('a non-Croatian company or partner leaves the reference to the base', () => {
    expect(
      hrInvoiceReference({
        name: 'INV-2025-0001/1/1',
        companyCountryCode: 'BE',
        partnerCountryCode: 'HR',
      }),
    ).toBeUndefined();
    expect(
      hrInvoiceReference({
        name: 'INV-2025-0001/1/1',
        companyCountryCode: 'HR',
        partnerCountryCode: 'BE',
      }),
    ).toBeUndefined();
  });

  test('a name without a triple contributes no digits', () => {
    expect(
      hrInvoiceReference({ name: 'INV-2025', companyCountryCode: 'HR', partnerCountryCode: 'HR' }),
    ).toBe('HR00 ');
  });
});

describe('HR business process type', () => {
  test('the selection keys are the Odoo ones', () => {
    expect(HR_PROCESS_TYPES).toEqual([
      'P1',
      'P2',
      'P3',
      'P4',
      'P5',
      'P6',
      'P7',
      'P8',
      'P9',
      'P10',
      'P11',
      'P12',
      'P99',
    ]);
  });

  test('defaults: P9 for credit notes, P1 for customer invoices, nothing else', () => {
    expect(computeHrProcessType('out_refund')).toBe('P9');
    expect(computeHrProcessType('out_invoice')).toBe('P1');
    expect(computeHrProcessType('in_invoice')).toBeNull();
    expect(computeHrProcessType('entry')).toBeNull();
  });

  test('an existing value is never overwritten', () => {
    expect(computeHrProcessType('out_refund', 'P10')).toBe('P10');
    expect(computeHrProcessType('out_invoice', 'P99')).toBe('P99');
  });

  test('P9 is refused outside credit notes', () => {
    expect(
      checkHrProcessType({ countryCode: 'HR', moveType: 'out_invoice', processType: 'P9' }),
    ).toBe('Business Process Type P9 can only be used with credit notes.');
  });

  test('Croatian credit notes must use P9 or P10', () => {
    expect(
      checkHrProcessType({ countryCode: 'HR', moveType: 'out_refund', processType: 'P1' }),
    ).toBe('Credit notes must use Business Process Type P9 or P10.');
    expect(
      checkHrProcessType({ countryCode: 'HR', moveType: 'out_refund', processType: 'P9' }),
    ).toBeNull();
    expect(
      checkHrProcessType({ countryCode: 'HR', moveType: 'out_refund', processType: 'P10' }),
    ).toBeNull();
  });

  test('the constraint does not apply outside Croatia', () => {
    expect(
      checkHrProcessType({ countryCode: 'BE', moveType: 'out_invoice', processType: 'P9' }),
    ).toBeNull();
  });
});

describe('HR move state helpers', () => {
  test('a fiscalization status forces the reset button off, even "0"', () => {
    // '0' is a non-empty string: truthy in Python and JavaScript.
    expect(computeHrShowResetToDraftButton(true, '0')).toBe(false);
    expect(computeHrShowResetToDraftButton(true, '1')).toBe(false);
    expect(computeHrShowResetToDraftButton(true, null)).toBe(true);
    expect(computeHrShowResetToDraftButton(false, '1')).toBe(false);
  });

  test('the fiscal user domain targets internal user partners', () => {
    expect(hrFiscalUserDomain([3, 5])).toEqual([['user_ids', 'in', [3, 5]]]);
  });

  test('addendum values before sending', () => {
    expect(
      hrSendAddendumValues({ name: 'INV-2025-0007/1/2', sendingTime: '2025-01-02 10:00:00' }),
    ).toEqual({
      fiscalization_number: '7/1/2',
      invoice_sending_time: '2025-01-02 10:00:00',
    });
  });
});
