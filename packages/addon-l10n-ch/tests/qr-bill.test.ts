import { describe, expect, test } from 'bun:test';

import {
  buildSwissQrValues,
  filterSwissQrText,
  isIso11649Reference,
  isQrReference,
  mod10r,
  partnerAddressLines,
  swissQrGenerationParams,
  UNICODE_ALLOWED,
  type SwissQrBillInput,
} from '@odoo/addon-l10n-ch';

const QR_IBAN = 'CH21 3080 8001 2345 6782 7';
const QRR = '210000000003139471430009017';

// The partner data of test_swissqr.py:33-74.
const bill: SwissQrBillInput = {
  creditor: {
    iban: 'CH15 3881 5158 3845 3843 7',
    name: 'company_1_data',
    street: 'Route de Berne 88',
    street2: '',
    zip: '2000',
    city: 'Neuchâtel',
    countryCode: 'CH',
  },
  debtor: {
    name: 'Partner',
    street: 'Route de Berne 41',
    street2: '',
    zip: '1000',
    city: 'Lausanne',
    countryCode: 'CH',
  },
  amount: 42,
  currencyName: 'CHF',
  freeCommunication: 'ABC 421',
  structuredCommunication: '',
};

// test_swissqr.py:104-139, one payload line per entry (seven empty lines
// between the creditor country and the amount).
const expectedPayload = [
  'SPC',
  '0200',
  '1',
  'CH1538815158384538437',
  'S',
  'company_1_data',
  'Route de Berne',
  '88',
  '2000',
  'Neuchâtel',
  'CH',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '42.00',
  'CHF',
  'S',
  'Partner',
  'Route de Berne',
  '41',
  '1000',
  'Lausanne',
  'CH',
  'NON',
  '',
  'ABC 421',
  'EPD',
];

describe('mod10r (business_data.py:88-98)', () => {
  test('appends the recursive check digit', () => {
    expect(mod10r('00000000000000001234567890')).toBe('000000000000000012345678903');
    expect(mod10r('21000000000313947143000901')).toBe(QRR);
    expect(mod10r('')).toBe('0');
  });

  test('non-digits do not move the carry', () => {
    expect(mod10r('12a34').slice(-1)).toBe(mod10r('1234').slice(-1));
  });
});

describe('reference predicates (res_bank.py:214-232)', () => {
  test('isQrReference needs 27 digits and the mod10r check', () => {
    expect(isQrReference(QRR)).toBe(true);
    expect(isQrReference('21 00000 00003 13947 14300 09017')).toBe(false);
    expect(isQrReference('210000000003139471430009018')).toBe(false);
    expect(isQrReference('21000000000313947143000901')).toBe(false);
    expect(isQrReference(null)).toBe(false);
  });

  test('isIso11649Reference validates SCOR modulo 97', () => {
    expect(isIso11649Reference('RF18539007547034')).toBe(true);
    expect(isIso11649Reference('RF18 5390 0754 7034')).toBe(true);
    expect(isIso11649Reference('RF712348231')).toBe(true);
    expect(isIso11649Reference('RF48539007547034')).toBe(false);
    expect(isIso11649Reference('DE18539007547034')).toBe(false);
    expect(isIso11649Reference('RF18')).toBe(false);
    expect(isIso11649Reference(null)).toBe(false);
  });
});

describe('filterSwissQrText (res_bank.py:94-101)', () => {
  test('collapses whitespace and strips', () => {
    expect(filterSwissQrText('\t   Aaa    \n  Bb   ')).toBe('Aaa Bb');
    expect(filterSwissQrText('@  \u202f88\nline 2  ')).toBe('@ 88 line 2');
    expect(filterSwissQrText(null)).toBe('');
    expect(filterSwissQrText(undefined)).toBe('');
  });

  test('keeps allowed characters and removes forbidden ones', () => {
    const spaceChars = new Set<string>([
      ...'\x09\x0a\x0b\x0c\x0d\x1c\x1d\x1e\x1f\u0085\u00a0\u1680',
      ...Array.from({ length: 11 }, (_, index) => String.fromCharCode(0x2000 + index)),
      '\u2028',
      '\u2029',
      '\u202f',
      '\u205f',
    ]);
    const allowed = [...UNICODE_ALLOWED]
      .filter((char) => char !== '\u00a0')
      .sort()
      .join('');
    const rejected = Array.from({ length: 0x2100 }, (_, code) => String.fromCharCode(code))
      .filter((char) => !UNICODE_ALLOWED.has(char) && !spaceChars.has(char))
      .join('');

    expect(filterSwissQrText(allowed)).toBe(allowed.trim());
    expect(filterSwissQrText(rejected)).toBe('');
    expect(filterSwissQrText([...spaceChars].join('-'))).toBe(
      Array.from({ length: spaceChars.size - 1 }, () => '-').join(' '),
    );
    expect(allowed.length + rejected.length + spaceChars.size).toBe(0x2100);
  });
});

describe('partnerAddressLines (res_bank.py:188-211)', () => {
  test('splits street and number', () => {
    expect(
      partnerAddressLines({ street: 'Route de Berne 41', zip: '1000', city: 'Lausanne' }),
    ).toEqual(['Route de Berne', '41', '1000', 'Lausanne']);
    expect(
      partnerAddressLines({ street: 'Crab street, 11', zip: '4242', city: 'Crab City' }),
    ).toEqual(['Crab street', '11', '4242', 'Crab City']);
  });

  test('street2 completes the building number when it fits in 16 chars', () => {
    expect(partnerAddressLines({ street: 'Route de Berne 41', street2: '123 \nStreet' })).toEqual([
      'Route de Berne',
      '41 123 Street',
      '',
      '',
    ]);
    expect(
      partnerAddressLines({ street: 'Route de Berne 41', street2: 'a very long street name' }),
    ).toEqual(['Route de Berne', '41', '', '']);
  });

  test('street2 becomes the street name when the street has no number', () => {
    expect(partnerAddressLines({ street: 'Crab street', street2: '11 bis' })).toEqual([
      'Crab street bis',
      '11',
      '',
      '',
    ]);
  });

  test('truncates to the QR-bill limits', () => {
    const [street, number, zip, city] = partnerAddressLines({
      street: 'S'.repeat(80) + ' 1',
      zip: '1'.repeat(20),
      city: 'C'.repeat(40),
    });
    expect(street).toHaveLength(70);
    expect(number.length).toBeLessThanOrEqual(16);
    expect(zip).toHaveLength(16);
    expect(city).toHaveLength(35);
  });
});

describe('buildSwissQrValues (res_bank.py:103-167)', () => {
  test('builds the payload of test_swissqr.py', () => {
    expect(buildSwissQrValues(bill)).toEqual(expectedPayload);
  });

  test('QR-IBAN forces the QRR reference and the QR-IBAN account', () => {
    const lines = buildSwissQrValues({
      ...bill,
      creditor: { ...bill.creditor, qrIban: QR_IBAN },
      structuredCommunication: QRR,
    });
    expect(lines[3]).toBe('CH2130808001234567827');
    expect(lines[27]).toBe('QRR');
    expect(lines[28]).toBe(QRR);
  });

  test('ISO 11649 reference becomes SCOR without spaces', () => {
    const lines = buildSwissQrValues({
      ...bill,
      structuredCommunication: 'RF18 5390 0754 7034',
    });
    expect(lines[27]).toBe('SCOR');
    expect(lines[28]).toBe('RF18539007547034');
  });

  test('removes newlines from every line', () => {
    const lines = buildSwissQrValues({
      ...bill,
      debtor: { ...bill.debtor, street2: '123 \nStreet' },
    });
    expect(lines.join('').includes('\n')).toBe(false);
  });

  test('free communication is filtered and truncated at 140 chars', () => {
    const short = buildSwissQrValues({ ...bill, freeCommunication: '  A  \u202fB  ' });
    expect(short[29]).toBe('A B');
    const long = buildSwissQrValues({ ...bill, freeCommunication: 'x'.repeat(141) });
    expect(long[29]).toBe('x'.repeat(137) + '...');
  });

  test('formats the amount with two decimals', () => {
    expect(buildSwissQrValues({ ...bill, amount: 0 })[18]).toBe('0.00');
    expect(buildSwissQrValues({ ...bill, amount: 1234.5 })[18]).toBe('1234.50');
  });
});

describe('swissQrGenerationParams (res_bank.py:174-186)', () => {
  test('uses the fixed Swiss barcode parameters', () => {
    expect(swissQrGenerationParams(bill)).toEqual({
      barcodeType: 'QR',
      width: 256,
      height: 256,
      quiet: 0,
      mask: 'ch_cross',
      value: expectedPayload.join('\n'),
      barLevel: 'M',
    });
  });
});
