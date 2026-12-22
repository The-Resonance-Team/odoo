import { describe, expect, test } from 'bun:test';

import {
  administrativeCenters,
  checkLogicalOperationalPoint,
  checkPhysicalGln,
  cleanPhone,
  extractPartyName,
  issuerDescription,
  personTypeCode,
  residenceType,
} from '@odoo/addon-l10n-es-edi-facturae';

// Sources: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py,
// res_partner.py, certificate.py and data/facturae_templates.xml (Odoo 20 @
// 67611077d3ee).

describe('extractPartyName (account_move.py:398-409)', () => {
  test('a company keeps the UNKNOWN defaults', () => {
    expect(
      extractPartyName({ name: 'Ayuntamiento de San Sebastián de los Reyes', isCompany: true }),
    ).toEqual({ firstname: 'UNKNOWN', surname: 'UNKNOWN', surname2: '' });
  });

  test('an individual splits first name and one or two surnames', () => {
    expect(extractPartyName({ name: 'John Ronald Reuel Tolkien', isCompany: false })).toEqual({
      firstname: 'John Ronald',
      surname: 'Reuel',
      surname2: 'Tolkien',
    });
    expect(extractPartyName({ name: 'John Tolkien', isCompany: false })).toEqual({
      firstname: 'John',
      surname: 'Tolkien',
      surname2: '',
    });
  });

  test('a one-word name stays UNKNOWN, and ", " is normalized first', () => {
    expect(extractPartyName({ name: 'Tolkien', isCompany: false })).toEqual({
      firstname: 'UNKNOWN',
      surname: 'UNKNOWN',
      surname2: '',
    });
    // Odoo replaces ', ' before splitting, so the order is swapped.
    expect(extractPartyName({ name: 'Tolkien, John', isCompany: false })).toEqual({
      firstname: 'Tolkien',
      surname: 'John',
      surname2: '',
    });
  });
});

describe('cleanPhone (account_move.py:19)', () => {
  test('drops spaces, dashes, parentheses and plus signs', () => {
    expect(cleanPhone('+34 912-345 (678)')).toBe('34912345678');
    expect(cleanPhone('8709310506')).toBe('8709310506');
  });
});

describe('personTypeCode (facturae_templates.xml:58)', () => {
  test('J for a company, F for an individual', () => {
    expect(personTypeCode(true)).toBe('J');
    expect(personTypeCode(false)).toBe('F');
  });
});

describe('residenceType (res_partner.py:67-75)', () => {
  test('Spain is R, an EU country U, the rest E', () => {
    expect(residenceType('ES')).toBe('R');
    expect(residenceType('BE')).toBe('U');
    expect(residenceType('US')).toBe('E');
  });

  test('an unset country behaves like an empty recordset: E', () => {
    expect(residenceType(null)).toBe('E');
    expect(residenceType(undefined)).toBe('E');
  });
});

describe('issuerDescription (certificate.py:15-28)', () => {
  test('sorts CN, OU, O, C then the rest, stably', () => {
    expect(
      issuerDescription([
        'ST=Wallonia',
        'CN=R&D Accounting',
        'C=BE',
        'OU=R&D Accounting',
        'O=Test Odoo SA',
        'L=Grand-Rosiere-Hottomont',
      ]),
    ).toBe(
      'CN=R&D Accounting, OU=R&D Accounting, O=Test Odoo SA, C=BE, ST=Wallonia, L=Grand-Rosiere-Hottomont',
    );
  });

  test('an empty list is an empty description', () => {
    expect(issuerDescription([])).toBe('');
  });
});

describe('administrativeCenters (account_move.py:265-284)', () => {
  const center = {
    type: 'facturae_ac',
    centerCode: 'L01281343',
    name: 'Intervención Municipal',
    countryCode: 'ES',
    phone: null,
    physicalGln: null,
    logicalOperationalPoint: null,
    roleCodes: ['01', '02', '03'],
  };

  test('one entry per role, as expected_ac_document.xml shows', () => {
    const centers = administrativeCenters([center]);
    expect(centers).toHaveLength(3);
    expect(centers.map((entry) => entry.roleTypeCode)).toEqual(['01', '02', '03']);
    expect(centers[0]).toEqual({
      centerCode: 'L01281343',
      name: 'Intervención Municipal',
      partner: center,
      partnerCountryCode: 'ESP',
      partnerPhone: null,
      physicalGln: null,
      logicalOperationalPoint: null,
      roleTypeCode: '01',
    });
  });

  test('a center without roles still produces one entry without a role code', () => {
    const centers = administrativeCenters([{ ...center, roleCodes: null }]);
    expect(centers).toHaveLength(1);
    expect(centers[0]?.roleTypeCode).toBeNull();
  });

  test('only facturae_ac children are kept', () => {
    expect(administrativeCenters([{ ...center, type: 'invoice' }])).toEqual([]);
  });

  test('the phone is cleaned and a non-Spanish country maps to its alpha-3 code', () => {
    const centers = administrativeCenters([
      { ...center, countryCode: 'BE', phone: '+32 2 555-01-00', roleCodes: [] },
    ]);
    expect(centers[0]?.partnerCountryCode).toBe('BEL');
    expect(centers[0]?.partnerPhone).toBe('3225550100');
  });

  test("an unknown country raises like Odoo's KeyError", () => {
    expect(() => administrativeCenters([{ ...center, countryCode: 'XX' }])).toThrow(
      'Country code XX is not in the Facturae country code table.',
    );
  });
});

describe('GLN checks (res_partner.py:50-65)', () => {
  test('a valid EAN-13 passes and an empty value is skipped', () => {
    expect(checkPhysicalGln('5901234123457')).toBeNull();
    expect(checkPhysicalGln(null)).toBeNull();
    expect(checkLogicalOperationalPoint('5901234123457')).toBeNull();
    expect(checkLogicalOperationalPoint('')).toBeNull();
  });

  test('an invalid check digit or length reports the Odoo message', () => {
    expect(checkPhysicalGln('5901234123458')).toBe('The Physical GLN entered is not valid.');
    expect(checkPhysicalGln('12345')).toBe('The Physical GLN entered is not valid.');
    expect(checkLogicalOperationalPoint('5901234123458')).toBe(
      'The Logical Operational Point entered is not valid.',
    );
  });

  test("Odoo's EAN-13 rule rejects a leading zero", () => {
    expect(checkPhysicalGln('0123456789012')).toBe('The Physical GLN entered is not valid.');
  });
});
