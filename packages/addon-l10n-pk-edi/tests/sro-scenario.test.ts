import { describe, expect, test } from 'bun:test';

import {
  SRO_ITEM_NAME_ERROR,
  duplicateSroItemNameError,
  duplicateSroNamesError,
  missingPkScenarioFields,
  pkScenariosWhitelisted,
  preparePkScenarioPayload,
  sroItemNameTaken,
  type PkSroItemRecord,
} from '@odoo/addon-l10n-pk-edi';

// l10n_pk_edi_sro.py:15-31, l10n_pk_edi_sro_item.py:12-16 and
// res_company.py:82-125 (Odoo 20 @ 67611077d3ee).

describe('duplicateSroNamesError (l10n_pk_edi_sro.py:15-31)', () => {
  test('a repeated (name, sale type) pair is reported', () => {
    expect(
      duplicateSroNamesError([
        { name: 'EIGHTH SCHEDULE', saleType: '24' },
        { name: 'EIGHTH SCHEDULE', saleType: '24' },
      ]),
    ).toBe(
      'A Statutory Regulatory Order with this name already exists for its Sale Type: EIGHTH SCHEDULE',
    );
  });

  test('the same name under another sale type is fine', () => {
    expect(
      duplicateSroNamesError([
        { name: 'A', saleType: '75' },
        { name: 'A', saleType: '24' },
      ]),
    ).toBeNull();
    expect(duplicateSroNamesError([{ name: 'A', saleType: '75' }])).toBeNull();
  });

  test('an empty name is reported as Unnamed', () => {
    expect(
      duplicateSroNamesError([
        { name: '', saleType: '75' },
        { name: '', saleType: '75' },
      ]),
    ).toContain('Unnamed');
  });

  test('the database scope is wider than the validated records', () => {
    const existing = [
      { name: 'A', saleType: '75' },
      { name: 'A', saleType: '75' },
      { name: 'B', saleType: '75' },
    ];
    expect(duplicateSroNamesError([{ name: 'A', saleType: '75' }], existing)).toContain('A');
    // Same-named rows of an unrelated sale type are outside the read_group domain.
    expect(duplicateSroNamesError([{ name: 'A', saleType: '24' }], existing)).toBeNull();
  });
});

describe('duplicateSroItemNameError (l10n_pk_edi_sro_item.py:12-16)', () => {
  const siblings = [
    { id: 1, name: '1(A)' },
    { id: 2, name: '1(A)' },
    { id: 3, name: '2' },
  ];

  test('a name repeated in the same SRO is rejected', () => {
    expect(sroItemNameTaken({ id: 1, name: '1(A)', sroId: 5 }, siblings)).toBe(true);
    expect(duplicateSroItemNameError({ id: 1, name: '1(A)', sroId: 5 }, siblings)).toBe(
      SRO_ITEM_NAME_ERROR,
    );
    expect(duplicateSroItemNameError({ id: 3, name: '2', sroId: 5 }, siblings)).toBeNull();
  });

  test('no SRO means no check', () => {
    expect(sroItemNameTaken({ id: 1, name: '1(A)', sroId: null }, siblings)).toBe(false);
  });

  test('empty names compare equal, like Python', () => {
    const empty: PkSroItemRecord[] = [
      { id: 1, name: false },
      { id: 2, name: false },
    ];
    expect(sroItemNameTaken({ id: 1, name: false, sroId: 5 }, empty)).toBe(true);
  });

  test('the record itself is skipped', () => {
    expect(sroItemNameTaken({ id: 1, name: 'x', sroId: 5 }, [{ id: 1, name: 'x' }])).toBe(false);
  });
});

describe('sandbox scenario decisions (res_company.py:82-125)', () => {
  test('the missing fields are listed in Odoo order', () => {
    expect(missingPkScenarioFields({ testAuthToken: null, vat: null, testVat: null })).toEqual([
      'Test Authentication Token',
      'Company Business Identification Number',
      'Registered Business Identification Number',
    ]);
    expect(missingPkScenarioFields({ testAuthToken: 't', vat: '1', testVat: null })).toEqual([
      'Registered Business Identification Number',
    ]);
    expect(missingPkScenarioFields({ testAuthToken: 't', vat: '1', testVat: '2' })).toEqual([]);
  });

  test('the seller number is stripped and only a Registered buyer is replaced', () => {
    const registered = preparePkScenarioPayload(
      { buyerRegistrationType: 'Registered', buyerNTNCNIC: '1111111', other: 1 },
      '417-4942',
      '212-0191',
    );
    expect(registered).toEqual({
      buyerRegistrationType: 'Registered',
      buyerNTNCNIC: '2120191',
      sellerNTNCNIC: '4174942',
      other: 1,
    });

    const source = { buyerRegistrationType: 'Unregistered', buyerNTNCNIC: '1111111' };
    const unregistered = preparePkScenarioPayload(source, '4174942', '2120191');
    expect(unregistered.buyerNTNCNIC).toBe('1111111');
    // A copy is returned and the input is not modified.
    expect(unregistered).not.toBe(source);
    expect(source).toEqual({ buyerRegistrationType: 'Unregistered', buyerNTNCNIC: '1111111' });
  });

  test('one success whitelists and a failure never clears it', () => {
    expect(pkScenariosWhitelisted(false, 1, 3)).toBe(true);
    expect(pkScenariosWhitelisted(false, 3, 3)).toBe(false);
    expect(pkScenariosWhitelisted(true, 3, 3)).toBe(true);
    expect(pkScenariosWhitelisted(false, 0, 0)).toBe(false);
    expect(pkScenariosWhitelisted(true, 0, 0)).toBe(true);
  });
});
