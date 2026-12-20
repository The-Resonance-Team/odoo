import { describe, expect, test } from 'bun:test';

import {
  clearsSameVatPartner,
  frIdentifierFields,
  preferredRoutingIdentifier,
  reportFooterSiretSuffix,
  sirenFromIdentifiers,
  sirenFromVat,
  siretFromIdentifiers,
} from '@odoo/addon-l10n-fr';

describe('SIREN from VAT', () => {
  test('the three Odoo test cases', () => {
    expect(sirenFromVat('FR23334175221')).toBe('334175221');
    expect(sirenFromVat('fr 23 334 175 221')).toBe('334175221');
    expect(sirenFromVat('BE23334175221')).toBeNull();
  });

  test('only spaces are removed and the match must be whole', () => {
    expect(sirenFromVat('FR23.334.175.221')).toBeNull();
    // Every space is removed, including the surrounding ones.
    expect(sirenFromVat(' FR23334175221 ')).toBe('334175221');
    expect(sirenFromVat('FR2333417522')).toBeNull();
    expect(sirenFromVat(null)).toBeNull();
  });

  test('the checksum is not verified here', () => {
    expect(sirenFromVat('FR99123456789')).toBe('123456789');
  });
});

describe('SIRET and SIREN computes', () => {
  test('identifier fields extend the base list', () => {
    expect(frIdentifierFields()).toEqual(['vat', 'FR_SIRET', 'FR_SIREN']);
    expect(frIdentifierFields(['vat', 'other'])).toEqual(['vat', 'other', 'FR_SIRET', 'FR_SIREN']);
  });

  test('SIRET is read from additional identifiers', () => {
    expect(siretFromIdentifiers({ FR_SIRET: '78467169500087' })).toBe('78467169500087');
    expect(siretFromIdentifiers({})).toBeNull();
    expect(siretFromIdentifiers(null)).toBeNull();
  });

  test('SIREN is stored first, else deduced from SIRET', () => {
    expect(sirenFromIdentifiers({ FR_SIRET: '78467169500087' })).toBe('784671695');
    expect(sirenFromIdentifiers({ FR_SIRET: '78467169500087', FR_SIREN: '111111111' })).toBe(
      '111111111',
    );
    expect(sirenFromIdentifiers({ FR_SIREN: '222222222' })).toBe('222222222');
    expect(sirenFromIdentifiers({})).toBeNull();
  });
});

describe('same-VAT partner cleanup', () => {
  const base = { isFrench: true, sameVatPartnerFound: true };

  test('different SIRETs clear the link', () => {
    expect(
      clearsSameVatPartner({
        ...base,
        siret: '78467169500087',
        sameVatPartnerSiret: '71204961800739',
      }),
    ).toBe(true);
  });

  test('same or missing SIRET, no partner or non-French keep it', () => {
    expect(
      clearsSameVatPartner({
        ...base,
        siret: '78467169500087',
        sameVatPartnerSiret: '78467169500087',
      }),
    ).toBe(false);
    expect(
      clearsSameVatPartner({ ...base, siret: '78467169500087', sameVatPartnerSiret: null }),
    ).toBe(false);
    expect(
      clearsSameVatPartner({
        ...base,
        sameVatPartnerFound: false,
        siret: '1',
        sameVatPartnerSiret: '2',
      }),
    ).toBe(false);
    expect(
      clearsSameVatPartner({ ...base, isFrench: false, siret: '1', sameVatPartnerSiret: '2' }),
    ).toBe(false);
  });
});

describe('document layout footer', () => {
  test('only a French company with a SIRET appends the suffix', () => {
    expect(reportFooterSiretSuffix({ countryCode: 'FR', siret: '78467169500087' })).toBe(
      '<br/>SIRET: 78467169500087',
    );
    expect(reportFooterSiretSuffix({ countryCode: 'FR', siret: null })).toBeNull();
    expect(reportFooterSiretSuffix({ countryCode: 'BE', siret: '78467169500087' })).toBeNull();
  });
});

describe('preferred routing identifier', () => {
  test('a French FR_VAT becomes the FRCTC address with the SIREN', () => {
    expect(
      preferredRoutingIdentifier({
        countryCode: 'FR',
        current: { key: 'FR_VAT', scheme: '9957', value: 'FR23334175221' },
        vat: 'FR23334175221',
      }),
    ).toEqual({ scheme: '0225', value: '334175221', key: 'FR_CTC' });
  });

  test('other countries, keys or unparsable VATs keep the current value', () => {
    const current = { key: 'FR_VAT', scheme: '9957', value: 'FR23334175221' };
    expect(preferredRoutingIdentifier({ countryCode: 'BE', current, vat: 'FR23334175221' })).toBe(
      current,
    );
    expect(
      preferredRoutingIdentifier({
        countryCode: 'FR',
        current: { ...current, key: 'FR_SIRET' },
        vat: 'FR23334175221',
      }),
    ).toEqual({ ...current, key: 'FR_SIRET' });
    expect(preferredRoutingIdentifier({ countryCode: 'FR', current, vat: 'BE23334175221' })).toBe(
      current,
    );
    expect(
      preferredRoutingIdentifier({ countryCode: 'FR', current: null, vat: 'FR23334175221' }),
    ).toBeNull();
  });
});
