import { describe, expect, test } from 'bun:test';

import {
  filterTrAdditionalIdentifiers,
  isTaxOfficeFieldVisible,
  taxOfficeMissingMessage,
  taxOfficeName,
  taxOfficeStateCode,
  withTrTaxOfficeDisplayName,
} from '../index';

describe('l10n_tr partner helpers', () => {
  const metadata = {
    TR_MERSIS: { label: 'Mersis Number', countries: ['TR'] },
    TR_EN: { label: 'Company ID', countries: ['TR'] },
    AE_TRN: { label: 'TRN', countries: ['AE'] },
    DUNS: { label: 'DUNS', countries: false as const },
    OTHER: { label: 'Company ID' },
  };

  test('a Turkish partner keeps only identifiers available for TR', () => {
    expect(Object.keys(filterTrAdditionalIdentifiers(metadata, 'TR') ?? {})).toEqual([
      'TR_MERSIS',
      'TR_EN',
    ]);
  });

  test('other countries and empty metadata are unchanged', () => {
    expect(filterTrAdditionalIdentifiers(metadata, 'US')).toBe(metadata);
    expect(filterTrAdditionalIdentifiers(null, 'TR')).toBeNull();
  });

  test('display name appends the tax office only with show_address', () => {
    expect(withTrTaxOfficeDisplayName('Acme', 'Kadıköy Vergi Dairesi', { showAddress: true })).toBe(
      'Acme\nKadıköy Vergi Dairesi',
    );
    expect(withTrTaxOfficeDisplayName('Acme', 'Kadıköy Vergi Dairesi')).toBe('Acme');
    expect(
      withTrTaxOfficeDisplayName('Acme', 'Kadıköy Vergi Dairesi', {
        showAddress: true,
        formattedDisplayName: true,
      }),
    ).toBe('Acme');
    expect(withTrTaxOfficeDisplayName('Acme', null, { showAddress: true })).toBe('Acme');
  });

  test('the missing-tax-office message is the English source string', () => {
    expect(taxOfficeMissingMessage(null)).toBe('The Turkish Tax Office field must be filled');
    expect(taxOfficeMissingMessage(7n)).toBeNull();
  });

  test('tax office name and related state code', () => {
    expect(taxOfficeName({ name: 'Kadıköy Vergi Dairesi' })).toBe('Kadıköy Vergi Dairesi');
    expect(taxOfficeName(null)).toBeNull();
    expect(taxOfficeStateCode('34')).toBe('34');
    expect(taxOfficeStateCode(null)).toBeNull();
  });

  test('the tax office field is visible only for TR', () => {
    expect(isTaxOfficeFieldVisible('TR')).toBe(true);
    expect(isTaxOfficeFieldVisible('US')).toBe(false);
    expect(isTaxOfficeFieldVisible(null)).toBe(false);
  });
});
