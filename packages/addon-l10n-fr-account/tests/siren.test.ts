import { describe, expect, test } from 'bun:test';

import {
  compactIdentifier,
  isValidSiren,
  isValidSiret,
  luhnValid,
  sirenFromVat,
  siretToSiren,
} from '@odoo/addon-l10n-fr-account';

/**
 * Vectors: the SIRET/SIREN of the Odoo l10n_fr_account tests
 * (odoo-old/addons/l10n_fr_account/tests/test_res_partner.py:13-14), the VAT
 * vector of l10n_fr's test (l10n_fr/tests/test_res_partner.py:10-17) and
 * python-stdnum's documented rules.
 */
describe('French identifiers', () => {
  test('compact removes spaces, dots and dashes like stdnum', () => {
    expect(compactIdentifier('784 671.695-00087')).toBe('78467169500087');
    expect(compactIdentifier('334175221')).toBe('334175221');
  });

  test('Luhn accepts valid digit strings and rejects everything else', () => {
    expect(luhnValid('334175221')).toBe(true);
    expect(luhnValid('78467169500087')).toBe(true);
    expect(luhnValid('334175222')).toBe(false);
    expect(luhnValid('')).toBe(false);
    expect(luhnValid('33417522A')).toBe(false);
  });

  test('SIREN is exactly 9 digits passing Luhn', () => {
    expect(isValidSiren('334175221')).toBe(true);
    expect(isValidSiren('784671695')).toBe(true);
    expect(isValidSiren('334 175 221')).toBe(true);
    expect(isValidSiren('334175222')).toBe(false);
    expect(isValidSiren('33417522')).toBe(false);
    expect(isValidSiren('3341752210')).toBe(false);
    expect(isValidSiren('')).toBe(false);
  });

  test('SIRET is exactly 14 digits passing Luhn', () => {
    for (const siret of ['78467169500087', '71204961800739']) {
      expect(isValidSiret(siret)).toBe(true);
      expect(isValidSiren(siretToSiren(siret))).toBe(true);
    }
    expect(isValidSiret('78467169500088')).toBe(false);
    expect(isValidSiret('7846716950008')).toBe(false);
    expect(isValidSiret('')).toBe(false);
  });

  test('La Poste SIRETs use the digit-sum rule instead of Luhn', () => {
    // 35600000000001: digit sum 15 (multiple of 5) but Luhn sum 15.
    expect(luhnValid('35600000000001')).toBe(false);
    expect(isValidSiret('35600000000001')).toBe(true);
    // 35600000000002: digit sum 16, not a multiple of 5.
    expect(isValidSiret('35600000000002')).toBe(false);
  });

  test('siretToSiren keeps the first 9 compacted characters without validating', () => {
    expect(siretToSiren('78467169500087')).toBe('784671695');
    expect(siretToSiren('784 671 695 00087')).toBe('784671695');
    expect(siretToSiren('123')).toBe('123');
  });

  test('sirenFromVat full-matches FR[A-Z0-9]{2}([0-9]{9}) case-insensitively', () => {
    expect(sirenFromVat('FR23334175221')).toBe('334175221');
    expect(sirenFromVat('fr 23 334 175 221')).toBe('334175221');
    expect(sirenFromVat('BE23334175221')).toBeNull();
    expect(sirenFromVat('FRXX334175221')).toBe('334175221');
    expect(sirenFromVat('FR2333417522')).toBeNull();
    expect(sirenFromVat('FR233341752211')).toBeNull();
    expect(sirenFromVat(null)).toBeNull();
  });
});
