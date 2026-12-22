import { describe, expect, test } from 'bun:test';
import {
  getRecipientValues,
  l10nEsTbaiPartnerHasNif,
  type TbaiPartner,
} from '@odoo/addon-l10n-es-edi-tbai';

// Mirrors odoo-old/addons/l10n_es_edi_tbai/tests/test_tbai_recipient_id_types.py.
function partner(overrides: Partial<TbaiPartner> = {}): TbaiPartner {
  return {
    name: 'TBAI ID Types Partner',
    vat: null,
    countryCode: null,
    countryGroupCodes: [''],
    ...overrides,
  };
}

describe('l10nEsTbaiPartnerHasNif (l10n_es_edi_tbai_document.py:402-410)', () => {
  test('a Spanish VAT is a NIF, a foreign or N-prefixed one is not', () => {
    expect(l10nEsTbaiPartnerHasNif(partner({ countryCode: 'ES', vat: 'ESF35999705' }))).toBe(true);
    expect(l10nEsTbaiPartnerHasNif(partner({ countryCode: 'BE', vat: 'BE0477472701' }))).toBe(
      false,
    );
    expect(l10nEsTbaiPartnerHasNif(partner({ countryCode: 'ES', vat: 'N0011452J' }))).toBe(false);
    expect(l10nEsTbaiPartnerHasNif(partner({ countryCode: 'ES', vat: null }))).toBe(false);
  });
});

describe('getRecipientValues (l10n_es_edi_tbai_document.py:412-436)', () => {
  test('Spanish partner with NIF uses the NIF block without the ES prefix', () => {
    const values = getRecipientValues(partner({ countryCode: 'ES', vat: 'ESF35999705' }));
    expect('recipient' in values && values.recipient.nif).toBe('F35999705');
    expect('recipient' in values && 'altIdType' in values.recipient).toBe(false);
  });

  test('intra-EU partner with a VAT uses IDType 02 and the full VAT', () => {
    const values = getRecipientValues(
      partner({ countryCode: 'BE', countryGroupCodes: ['EU'], vat: 'BE0477472701' }),
    );
    expect('recipient' in values && values.recipient.altIdType).toBe('02');
    expect('recipient' in values && values.recipient.altIdNumber).toBe('BE0477472701');
  });

  test('EU country without a VAT is not 02', () => {
    const values = getRecipientValues(partner({ countryCode: 'BE', countryGroupCodes: ['EU'] }));
    expect('recipient' in values && values.recipient.altIdType).toBe('06');
    expect('recipient' in values && values.recipient.altIdNumber).toBe('NO_DISPONIBLE');
  });

  test('passport priority', () => {
    const values = getRecipientValues(
      partner({
        countryCode: 'US',
        passport: 'PASS-1',
        foreignId: 'FID-1',
        resCert: 'RESCERT-1',
        otherId: 'OTHER-1',
      }),
    );
    expect('recipient' in values && values.recipient.altIdType).toBe('03');
    expect('recipient' in values && values.recipient.altIdNumber).toBe('PASS-1');
    expect('recipient' in values && values.recipient.altIdCountry).toBe('US');
  });

  test('residence ID when there is no passport', () => {
    const values = getRecipientValues(
      partner({ countryCode: 'US', foreignId: 'FID-1', resCert: 'RESCERT-1' }),
    );
    expect('recipient' in values && values.recipient.altIdType).toBe('04');
    expect('recipient' in values && values.recipient.altIdNumber).toBe('FID-1');
  });

  test('residence certificate when there is no passport or residence ID', () => {
    const values = getRecipientValues(partner({ countryCode: 'US', resCert: 'RESCERT-1' }));
    expect('recipient' in values && values.recipient.altIdType).toBe('05');
    expect('recipient' in values && values.recipient.altIdNumber).toBe('RESCERT-1');
  });

  test('other document only', () => {
    const values = getRecipientValues(partner({ countryCode: 'US', otherId: 'OTHER-1' }));
    expect('recipient' in values && values.recipient.altIdType).toBe('06');
    expect('recipient' in values && values.recipient.altIdNumber).toBe('OTHER-1');
  });

  test('falls back to the VAT as residence ID', () => {
    const values = getRecipientValues(partner({ countryCode: 'US', vat: 'US-999' }));
    expect('recipient' in values && values.recipient.altIdType).toBe('04');
    expect('recipient' in values && values.recipient.altIdNumber).toBe('US-999');
  });

  test('no VAT and no country', () => {
    const values = getRecipientValues(partner());
    expect('recipient' in values && values.recipient.altIdType).toBe('06');
    expect('recipient' in values && values.recipient.altIdNumber).toBe('NO_DISPONIBLE');
    expect('recipient' in values && values.recipient.altIdCountry).toBeNull();
  });

  test('simplified invoice without VAT skips the recipient', () => {
    expect(getRecipientValues(partner({ countryCode: 'US' }), true)).toEqual({});
  });

  test('a Spanish-resident partner identified by passport has no NIF', () => {
    const passportPartner = partner({ countryCode: 'ES', passport: 'PASS-1' });
    const values = getRecipientValues(passportPartner);
    expect('recipient' in values && values.recipient.altIdType).toBe('03');
    expect('recipient' in values && values.recipient.altIdNumber).toBe('PASS-1');
    expect(l10nEsTbaiPartnerHasNif(passportPartner)).toBe(false);
  });

  test('the address joins street, street2 and city', () => {
    const values = getRecipientValues(
      partner({ street: 'Rue Sans Souci 1', street2: 'Box 2', city: 'Brussels' }),
    );
    expect('recipient' in values && values.recipient.partnerAddress).toBe(
      'Rue Sans Souci 1, Box 2, Brussels',
    );
  });
});
