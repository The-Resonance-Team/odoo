import { describe, expect, test } from 'bun:test';

import {
  canChangeFiscalCountry,
  forceRestrictiveAuditTrail,
  getL10nDeStnrNational,
  restrictiveAuditTrailError,
} from '@odoo/addon-l10n-de';

describe('canChangeFiscalCountry (l10n_de res_company.py:19-27)', () => {
  const base = {
    fiscalCountryCodeByCompany: { 1: 'DE', 2: 'AT' } as Record<number, string | null>,
    nextFiscalCountryCode: 'FR',
    companiesWithMoves: new Set<number>(),
  };

  test('a German company with moves blocks the change', () => {
    expect(canChangeFiscalCountry({ ...base, companiesWithMoves: new Set([1]) })).toBe(false);
  });

  test('a German company without moves allows it', () => {
    expect(canChangeFiscalCountry(base)).toBe(true);
  });

  test('switching to DE is always allowed', () => {
    expect(
      canChangeFiscalCountry({
        ...base,
        nextFiscalCountryCode: 'DE',
        companiesWithMoves: new Set([1]),
      }),
    ).toBe(true);
  });

  test('only German companies are considered', () => {
    expect(canChangeFiscalCountry({ ...base, companiesWithMoves: new Set([2]) })).toBe(true);
    expect(
      canChangeFiscalCountry({
        ...base,
        fiscalCountryCodeByCompany: { 2: 'AT' },
        companiesWithMoves: new Set([2]),
      }),
    ).toBe(true);
  });

  test('an unset fiscal country is not German', () => {
    expect(
      canChangeFiscalCountry({
        ...base,
        fiscalCountryCodeByCompany: { 1: null },
        companiesWithMoves: new Set([1]),
      }),
    ).toBe(true);
  });
});

describe('forceRestrictiveAuditTrail (l10n_de res_company.py:29-33)', () => {
  test('is forced exactly for DE', () => {
    expect(forceRestrictiveAuditTrail('DE')).toBe(true);
    expect(forceRestrictiveAuditTrail('AT')).toBe(false);
    expect(forceRestrictiveAuditTrail('de')).toBe(false);
    expect(forceRestrictiveAuditTrail(null)).toBe(false);
  });
});

describe('restrictiveAuditTrailError (account company.py:410-413)', () => {
  test('refuses to disable a forced audit trail', () => {
    expect(
      restrictiveAuditTrailError({
        restrictiveAuditTrail: false,
        forceRestrictiveAuditTrail: true,
      }),
    ).toBe("Can't disable restricted audit trail: forced by localization.");
  });

  test('allows enabling and non-forced companies', () => {
    expect(
      restrictiveAuditTrailError({
        restrictiveAuditTrail: true,
        forceRestrictiveAuditTrail: true,
      }),
    ).toBeNull();
    expect(
      restrictiveAuditTrailError({
        restrictiveAuditTrail: false,
        forceRestrictiveAuditTrail: false,
      }),
    ).toBeNull();
  });
});

describe('getL10nDeStnrNational (l10n_de res_company.py:40-58)', () => {
  test('converts a German regional number to the country-wide form', () => {
    expect(
      getL10nDeStnrNational({
        stnr: '181/815/0815 5',
        countryCode: 'DE',
        stateName: 'Nordrhein-Westfalen',
      }),
    ).toEqual({ national: '5181081508155', error: null });
  });

  test('keeps a valid 13-digit number verbatim after the format fallback', () => {
    expect(
      getL10nDeStnrNational({ stnr: '1118018150815', countryCode: 'DE', stateName: 'Berlin' }),
    ).toEqual({ national: '1118018150815', error: null });
  });

  test('reports an invalid number', () => {
    expect(
      getL10nDeStnrNational({
        stnr: '4151181508156',
        countryCode: 'DE',
        stateName: 'Thüringen',
      }),
    ).toEqual({ national: null, error: 'not_valid' });
  });

  test('reports a state the number is not assigned to', () => {
    expect(
      getL10nDeStnrNational({ stnr: '20112312340', countryCode: 'DE', stateName: 'Atlantis' }),
    ).toEqual({ national: null, error: 'not_compatible_with_state' });
  });

  test('a non-German company keeps the raw value', () => {
    expect(
      getL10nDeStnrNational({ stnr: '181/815/0815 5', countryCode: 'AT', stateName: 'Wien' }),
    ).toEqual({ national: '181/815/0815 5', error: null });
  });

  test('an empty Steuernummer stays null', () => {
    expect(getL10nDeStnrNational({ stnr: null, countryCode: 'DE', stateName: 'Berlin' })).toEqual({
      national: null,
      error: null,
    });
    expect(getL10nDeStnrNational({ stnr: '', countryCode: 'DE', stateName: null })).toEqual({
      national: null,
      error: null,
    });
  });
});
