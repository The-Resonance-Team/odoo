import { describe, expect, test } from 'bun:test';

import {
  compactIdentifier,
  isValidFrenchVat,
  isValidSiren,
  isValidSiret,
  passesLuhn,
} from '@odoo/addon-l10n-fr';

describe('identifier checks', () => {
  test('compact drops separators', () => {
    expect(compactIdentifier(' FR 23.334-175/221 ')).toBe('FR23334175221');
  });

  test('Luhn', () => {
    expect(passesLuhn('334175221')).toBe(true);
    expect(passesLuhn('78467169500087')).toBe(true);
    expect(passesLuhn('123456789')).toBe(false);
    expect(passesLuhn('not-a-number')).toBe(false);
  });

  test('SIREN', () => {
    expect(isValidSiren('334175221')).toBe(true);
    expect(isValidSiren('334 175 221')).toBe(true);
    expect(isValidSiren('123456789')).toBe(false);
    expect(isValidSiren('33417522')).toBe(false);
    expect(isValidSiren(null)).toBe(false);
  });

  test('SIRET', () => {
    expect(isValidSiret('78467169500087')).toBe(true);
    expect(isValidSiret('784 671 695 00087')).toBe(true);
    expect(isValidSiret('7846716950008')).toBe(false);
    expect(isValidSiret('78467169500088')).toBe(false);
    expect(isValidSiret(undefined)).toBe(false);
  });

  test('French VAT key', () => {
    expect(isValidFrenchVat('FR23334175221')).toBe(true);
    expect(isValidFrenchVat('fr 23 334 175 221')).toBe(true);
    expect(isValidFrenchVat('FR24334175221')).toBe(false);
    expect(isValidFrenchVat('BE23334175221')).toBe(false);
    expect(isValidFrenchVat('FRAB334175221')).toBe(false);
    expect(isValidFrenchVat('')).toBe(false);
  });
});
