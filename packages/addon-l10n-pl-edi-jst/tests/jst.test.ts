import { describe, expect, test } from 'bun:test';

import {
  buildJstPodmiot3,
  buildJstXmlValues,
  displayJstAddress,
  jstFlag,
  type JstPartner,
} from '@odoo/addon-l10n-pl-edi-jst';

// base.pl address format (odoo-old/odoo/addons/base/data/res_country_data.xml:1216-1223).
const PL_ADDRESS_FORMAT = '%(street)s\n%(street2)s\n%(zip)s %(city)s\n%(country_name)s';

function partner(overrides: Partial<JstPartner> = {}): JstPartner {
  return {
    name: 'Test Customer PL',
    vat: 'PL1111111111',
    countryCode: 'PL',
    countryName: 'Poland',
    countryAddressFormat: PL_ADDRESS_FORMAT,
    street: 'Partner St. 5',
    street2: null,
    zip: '30-001',
    city: 'Krakow',
    stateCode: null,
    stateName: null,
    email: null,
    phone: null,
    ...overrides,
  };
}

// The JST test fixture (l10n_pl_edi_jst/tests/test_l10n_pl_edi_jst.py:17-26).
const lgu = partner({
  name: 'Krakow Municipality',
  vat: 'PL9999999999',
  street: 'Municipality St. 9',
});

describe('displayJstAddress (account_move.py:14-15)', () => {
  test('renders _display_address(True) with the country name', () => {
    // standert_fa3_format_with_jst.xml:37 (Podmiot3/Adres/AdresL1).
    expect(displayJstAddress(partner())).toBe('Partner St. 5 30-001 Krakow Poland');
  });

  test('collapses every newline run to one space', () => {
    expect(displayJstAddress(partner({ street2: 'Suite 2', city: null, zip: null }))).toBe(
      'Partner St. 5 Suite 2 Poland',
    );
  });
});

describe('buildJstXmlValues (account_move.py:9-30)', () => {
  test('a parent LGU becomes the buyer and the partner the subordinate', () => {
    // standert_fa3_format_with_jst.xml:18-40 (Podmiot2 and Podmiot3).
    expect(buildJstXmlValues({ commercialPartner: partner(), parentLgu: lgu })).toEqual({
      buyer: lgu,
      buyer_address: 'Municipality St. 9 30-001 Krakow Poland',
      jst_subordinate: partner(),
      jst_subordinate_address: 'Partner St. 5 30-001 Krakow Poland',
    });
  });

  test('without a parent LGU only the subordinate keys are cleared', () => {
    expect(buildJstXmlValues({ commercialPartner: partner(), parentLgu: null })).toEqual({
      jst_subordinate: null,
      jst_subordinate_address: null,
    });
  });
});

describe('jstFlag (fa3_template.xml:4-11)', () => {
  test('1 with a subordinate, 2 without', () => {
    expect(jstFlag(partner())).toBe('1');
    expect(jstFlag(null)).toBe('2');
  });
});

describe('buildJstPodmiot3 (fa3_template.xml:12-40)', () => {
  test('the Odoo JST fixture renders the expected Podmiot3', () => {
    // standert_fa3_format_with_jst.xml:30-40 (Podmiot3).
    expect(buildJstPodmiot3(partner(), displayJstAddress(partner()))).toEqual({
      nip: '1111111111',
      nazwa: 'Test Customer PL',
      adres: {
        kodKraju: 'PL',
        adresL1: 'Partner St. 5 30-001 Krakow Poland',
        adresL2: null,
      },
      daneKontaktowe: null,
      rola: '8',
    });
  });

  test('no subordinate means no Podmiot3', () => {
    expect(buildJstPodmiot3(null, null)).toBeNull();
  });

  test('NIP needs a VAT whose country is PL', () => {
    // line 15: jst_subordinate.vat and (get_vat_country(vat) or country_code) == 'PL'
    expect(buildJstPodmiot3(partner({ vat: null }), '')?.nip).toBeNull();
    expect(buildJstPodmiot3(partner({ vat: 'DE123456789' }), '')?.nip).toBeNull();
    // The VAT prefix wins over the partner country.
    expect(
      buildJstPodmiot3(partner({ vat: 'DE123456789', countryCode: 'PL' }), '')?.nip,
    ).toBeNull();
    // A domestic VAT number uses the partner country.
    expect(buildJstPodmiot3(partner({ vat: '1111111111', countryCode: 'PL' }), '')?.nip).toBe(
      '1111111111',
    );
    expect(buildJstPodmiot3(partner({ vat: '1111111111', countryCode: 'DE' }), '')?.nip).toBeNull();
    // A PL prefix wins over the partner country.
    expect(buildJstPodmiot3(partner({ vat: 'PL1111111111', countryCode: 'DE' }), '')?.nip).toBe(
      '1111111111',
    );
  });

  test('Adres needs a street, zip, city or country', () => {
    const noAddress = partner({
      street: null,
      street2: null,
      zip: null,
      city: null,
      countryCode: null,
      countryName: null,
    });
    expect(buildJstPodmiot3(noAddress, '')?.adres).toBeNull();
    expect(buildJstPodmiot3(noAddress, '')?.nazwa).toBe('Test Customer PL');
  });

  test('AdresL2 is the street2 when set', () => {
    expect(buildJstPodmiot3(partner({ street2: 'Suite 2' }), 'addr')?.adres).toEqual({
      kodKraju: 'PL',
      adresL1: 'addr',
      adresL2: 'Suite 2',
    });
  });

  test('DaneKontaktowe is emitted when email or phone is set', () => {
    expect(buildJstPodmiot3(partner({ email: 'a@b.pl', phone: null }), '')?.daneKontaktowe).toEqual(
      {
        email: 'a@b.pl',
        telefon: null,
      },
    );
    expect(buildJstPodmiot3(partner({ email: null, phone: '123' }), '')?.daneKontaktowe).toEqual({
      email: null,
      telefon: '123',
    });
    expect(buildJstPodmiot3(partner({ email: null, phone: null }), '')?.daneKontaktowe).toBeNull();
  });
});
