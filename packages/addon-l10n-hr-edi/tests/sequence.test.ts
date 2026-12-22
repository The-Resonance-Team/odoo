import { describe, expect, test } from 'bun:test';

import {
  HR_SEQUENCE_FORMAT,
  deduceHrSequenceNumberReset,
  getHrSequenceFormatParam,
} from '@odoo/addon-l10n-hr-edi';

const journal = {
  code: 'INV',
  refundSequence: false,
  premisesLabel: '1',
  deviceLabel: '1',
  premisesLabelRefund: '9',
  deviceLabelRefund: '2',
};

describe('Croatian sequence format', () => {
  test('outside Croatia or outside sales the base mixin owns the format', () => {
    expect(
      getHrSequenceFormatParam({
        isHrCompany: false,
        isSaleDocument: true,
        previous: 'INV-2025-0001/1/1',
        moveType: 'out_invoice',
        journal,
        currentYear: 2025,
      }),
    ).toBeUndefined();
    expect(
      getHrSequenceFormatParam({
        isHrCompany: true,
        isSaleDocument: false,
        previous: 'INV-2025-0001/1/1',
        moveType: 'in_invoice',
        journal,
        currentYear: 2025,
      }),
    ).toBeUndefined();
  });

  test('a matching previous name keeps its year and sequence', () => {
    expect(
      getHrSequenceFormatParam({
        isHrCompany: true,
        isSaleDocument: true,
        previous: 'OLD-2024-0012/2/7',
        moveType: 'out_invoice',
        journal,
        currentYear: 2025,
      }),
    ).toEqual({
      format: HR_SEQUENCE_FORMAT,
      values: {
        code: 'INV',
        year: 2024,
        seq: 12,
        premises_label: '1',
        device_label: '1',
        seq_length: 4,
        year_length: 4,
        year_end_length: 1,
        month: 0,
        year_end: 0,
      },
    });
  });

  test('a first or unrecognized name starts at sequence 1 of the current year', () => {
    // In this branch year_length is fixed to 4 and year_end_length to 0.
    expect(
      getHrSequenceFormatParam({
        isHrCompany: true,
        isSaleDocument: true,
        previous: 'INV-2025',
        moveType: 'out_invoice',
        journal,
        currentYear: 2025,
      }),
    ).toEqual({
      format: HR_SEQUENCE_FORMAT,
      values: {
        code: 'INV',
        year: 2025,
        seq: 1,
        premises_label: '1',
        device_label: '1',
        seq_length: 4,
        year_length: 4,
        year_end_length: 0,
        month: 0,
      },
    });
  });

  test('a refund with its own sequence uses the refund labels', () => {
    const result = getHrSequenceFormatParam({
      isHrCompany: true,
      isSaleDocument: true,
      previous: 'INV-2025-0003/1/1',
      moveType: 'out_refund',
      journal: { ...journal, refundSequence: true },
      currentYear: 2025,
    });
    expect(result?.values.premises_label).toBe('9');
    expect(result?.values.device_label).toBe('2');
  });

  test('a refund without its own sequence uses the normal labels', () => {
    const result = getHrSequenceFormatParam({
      isHrCompany: true,
      isSaleDocument: true,
      previous: 'INV-2025-0003/1/1',
      moveType: 'out_refund',
      journal,
      currentYear: 2025,
    });
    expect(result?.values.premises_label).toBe('1');
    expect(result?.values.device_label).toBe('1');
  });

  test('missing journal or labels raise the Odoo validation messages', () => {
    const base = {
      isHrCompany: true,
      isSaleDocument: true,
      previous: 'INV-2025-0003/1/1',
      moveType: 'out_invoice' as const,
      currentYear: 2025,
    };
    expect(() => getHrSequenceFormatParam({ ...base, journal: null })).toThrow(
      'Journal is not set for this invoice.',
    );
    expect(() =>
      getHrSequenceFormatParam({ ...base, journal: { ...journal, premisesLabel: null } }),
    ).toThrow('Business premises label is not set on the journal.');
    expect(() =>
      getHrSequenceFormatParam({ ...base, journal: { ...journal, deviceLabel: null } }),
    ).toThrow('Issuing device label is not set on the journal.');
  });
});

describe('Croatian sequence reset', () => {
  test('a name in the HR format resets yearly', () => {
    expect(
      deduceHrSequenceNumberReset({
        isHrCompany: true,
        isSaleDocument: true,
        name: 'INV-2025-0003/1/1',
      }),
    ).toBe('year');
  });

  test('other names and non-Croatian companies leave the decision to the base', () => {
    expect(
      deduceHrSequenceNumberReset({ isHrCompany: true, isSaleDocument: true, name: 'INV-2025' }),
    ).toBeUndefined();
    expect(
      deduceHrSequenceNumberReset({
        isHrCompany: false,
        isSaleDocument: true,
        name: 'INV-2025-0003/1/1',
      }),
    ).toBeUndefined();
    expect(
      deduceHrSequenceNumberReset({ isHrCompany: true, isSaleDocument: true, name: null }),
    ).toBeUndefined();
  });
});
