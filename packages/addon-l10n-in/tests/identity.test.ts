import { describe, expect, test } from 'bun:test';

import {
  PAN_ENTITY_TYPES,
  TEST_GST_NUMBERS,
  checkVatIn,
  displayPanWarning,
  gstPartnerValues,
  gstStateWarning,
  gstinStateTin,
  isValidPan,
  panEntityType,
  panFromGstin,
  panValidationMessage,
  tanFromGstin,
  vatOnchangePlan,
  type GstStateRef,
} from '@odoo/addon-l10n-in';

const gujarat: GstStateRef = { id: 24, name: 'Gujarat', tin: '24' };
const maharashtra: GstStateRef = { id: 27, name: 'Maharashtra', tin: '27' };
const byTin = (tin: string): GstStateRef | null =>
  tin === '24' ? gujarat : tin === '27' ? maharashtra : null;

describe('GSTIN validation', () => {
  // Shapes taken from the six regexes of base res_partner.py:2089-2101.
  test('accepts each of the six GSTIN shapes', () => {
    expect(checkVatIn('24ABCPM8965E1ZE')).toBe(true); // normal
    expect(checkVatIn('24AAGCC7144L6ZE')).toBe(true); // company VAT from common.py
    expect(checkVatIn('36AAAAA1234AAZA')).toBe(true); // SEZ partner from common.py
    expect(checkVatIn('0412ABC12345UN1')).toBe(true); // UN/ON body
    expect(checkVatIn('0412ABC12345XYZ')).toBe(true); // revised NRI
    expect(checkVatIn('0412ABC12345NR9')).toBe(true); // NRI
    expect(checkVatIn('24ABCDX1234A1D5')).toBe(true); // TDS
    expect(checkVatIn('24ABCDE1234A1CZ')).toBe(true); // TCS
  });

  test('accepts the two EDI test numbers even though they are not GSTIN-shaped', () => {
    expect(TEST_GST_NUMBERS).toEqual(['36AABCT1332L011', '29AAGCB1286Q000']);
    for (const number of TEST_GST_NUMBERS) expect(checkVatIn(number)).toBe(true);
  });

  test('rejects empty, short, long and malformed values', () => {
    expect(checkVatIn(null)).toBe(false);
    expect(checkVatIn(undefined)).toBe(false);
    expect(checkVatIn('')).toBe(false);
    expect(checkVatIn('24ABCPM8965E1Z')).toBe(false); // 14 characters
    expect(checkVatIn('24ABCPM8965E1ZEE')).toBe(false); // 16 characters
    expect(checkVatIn('24ABCPM8965E1XE')).toBe(false); // 14th character outside [Z1-9A-J]
    expect(checkVatIn('24ABCPM8965E0ZE')).toBe(false); // registration number 0
    expect(checkVatIn('2AABCPM8965E1ZE')).toBe(false); // state code is two digits
    expect(checkVatIn('24abCPM8965E1ZE')).toBe(false); // uppercase only
  });

  test('reads the state TIN as the first two characters', () => {
    expect(gstinStateTin('24ABCPM8965E1ZE')).toBe('24');
    expect(gstinStateTin('07DELN10357E1DH')).toBe('07');
  });
});

describe('PAN', () => {
  test('accepts letter-digit-letter PANs with a known holder type and non-zero serial', () => {
    expect(isValidPan('ACUPA7085R')).toBe(true); // stdnum docstring
    expect(isValidPan('AAAPA1234A')).toBe(true);
    expect(isValidPan('aappv8261k')).toBe(true); // compact uppercases
    expect(isValidPan('aa ppv 8261k')).toBe(true); // spaces removed, uppercased
  });

  test('rejects wrong length, shape, holder type and zero serial', () => {
    expect(isValidPan(null)).toBe(false);
    expect(isValidPan('')).toBe(false);
    expect(isValidPan('ACUPA7085RR')).toBe(false); // too long
    expect(isValidPan('ABMPA32111')).toBe(false); // last character must be a letter
    expect(isValidPan('ABMXA3211G')).toBe(false); // unknown holder type X
    expect(isValidPan('ACUPA0000R')).toBe(false); // serial 0000
  });

  test('the holder type is the fourth character, lowercase, only for a valid PAN', () => {
    expect(panEntityType('ACUPA7085R')).toBe('p');
    expect(panEntityType('AAAGG1234F')).toBe('g');
    expect(panEntityType('ABMXA3211G')).toBe(null);
    expect(Object.keys(PAN_ENTITY_TYPES)).toEqual([
      'a',
      'b',
      'c',
      'f',
      'g',
      'h',
      'j',
      'l',
      'p',
      't',
      'k',
    ]);
  });

  test('validation message of the PAN entity constraint', () => {
    expect(panValidationMessage('ACUPA7085R')).toBe(null);
    expect(panValidationMessage('BAD')).toBe(
      'The entered PAN BAD seems invalid. Please enter a valid PAN.',
    );
    expect(panValidationMessage(null)).toBe(null);
  });
});

describe('PAN and TAN embedded in a GSTIN', () => {
  test('the PAN slice is characters 3-12, uppercased', () => {
    expect(panFromGstin('24ABCPM8965E1ZE')).toBe('ABCPM8965E');
  });

  test('a TAN-shaped slice that is not a valid PAN becomes the TAN', () => {
    // Odoo test_partner_details_on_invoice.py: government GSTIN.
    expect(tanFromGstin('07DELN10357E1DH')).toBe('DELN10357E');
    expect(panFromGstin('07DELN10357E1DH')).toBe('DELN10357E');
    expect(isValidPan('DELN10357E')).toBe(false);
  });

  test('a valid PAN slice yields no TAN, an invalid one neither PAN nor TAN yields null', () => {
    expect(tanFromGstin('24ABCPM8965E1ZE')).toBe(null);
    expect(tanFromGstin('24AAGCC7144L6ZE')).toBe(null);
    expect(tanFromGstin('36AAAAA1234AAZA')).toBe(null);
  });
});

describe('GST state warning', () => {
  const base = { fiscalCountryCodes: ['IN'], partnerStateId: maharashtra.id, stateByTin: byTin };

  test('a 99 state code warns that the country should not be India', () => {
    expect(gstStateWarning({ ...base, vat: '99ABCPM8965E1ZE' })).toEqual({
      code: 'country-should-be-other-than-india',
      state: null,
      message: "As per GSTN the country should be other than India, so it's recommended to",
    });
  });

  test('a state found by TIN that differs from the partner state warns', () => {
    expect(gstStateWarning({ ...base, vat: '24ABCPM8965E1ZE' })).toEqual({
      code: 'state-should-be',
      state: gujarat,
      message: "As per GSTN the state should be Gujarat, so it's recommended to",
    });
  });

  test('a matching state, an unknown TIN, a non-Indian fiscal country or an invalid VAT does not warn', () => {
    expect(gstStateWarning({ ...base, vat: '27ABCPM8965E1ZE' })).toBe(null);
    expect(gstStateWarning({ ...base, vat: '19ABCPM8965E1ZE' })).toBe(null);
    expect(gstStateWarning({ ...base, fiscalCountryCodes: ['US'], vat: '24ABCPM8965E1ZE' })).toBe(
      null,
    );
    expect(gstStateWarning({ ...base, vat: 'BAD' })).toBe(null);
    expect(gstStateWarning({ ...base, vat: null })).toBe(null);
  });
});

describe('PAN warning', () => {
  test('warns only when the VAT and PAN entity disagree', () => {
    expect(displayPanWarning({ vat: '24ABCPM8965E1ZE', panEntityName: 'ABCPM8965E' })).toBe(false);
    expect(displayPanWarning({ vat: '24ABCPM8965E1ZE', panEntityName: 'ABCDE1234F' })).toBe(true);
    expect(displayPanWarning({ vat: '24ABCPM8965E1ZE', panEntityName: null })).toBe(false);
    expect(displayPanWarning({ vat: null, panEntityName: 'ABCDE1234F' })).toBe(false);
  });
});

describe('GST partner values', () => {
  test('unknown fields are dropped, country/state become ids and treatment defaults to regular', () => {
    expect(
      gstPartnerValues({
        data: {
          name: 'Partner',
          country_id: { id: 105, name: 'India' },
          state_id: { id: 24, name: 'Gujarat' },
          unknown_field: 'x',
        },
        knownFields: ['name', 'country_id', 'state_id', 'l10n_in_gst_treatment'],
      }),
    ).toEqual({
      name: 'Partner',
      country_id: 105,
      state_id: 24,
      l10n_in_gst_treatment: 'regular',
    });
  });

  test('missing country/state become null and an existing treatment is kept', () => {
    expect(
      gstPartnerValues({
        data: { l10n_in_gst_treatment: 'composition' },
        knownFields: ['country_id', 'state_id', 'l10n_in_gst_treatment'],
      }),
    ).toEqual({ country_id: null, state_id: null, l10n_in_gst_treatment: 'composition' });
  });
});

describe('VAT onchange plan', () => {
  test('a valid GSTIN is uppercased and resolves its state and existing PAN entity', () => {
    expect(
      vatOnchangePlan({
        vat: '24ABCPM8965E1ZE',
        stateByTin: byTin,
        panEntityByName: (pan) => (pan === 'ABCPM8965E' ? 'Existing PAN entity' : null),
      }),
    ).toEqual({ vat: '24ABCPM8965E1ZE', state: gujarat, panEntityName: 'Existing PAN entity' });
  });

  test('an unknown PAN entity stays null and an invalid VAT does nothing', () => {
    expect(
      vatOnchangePlan({ vat: '27ABCPM8965E1ZE', stateByTin: byTin, panEntityByName: () => null }),
    ).toEqual({ vat: '27ABCPM8965E1ZE', state: maharashtra, panEntityName: null });
    expect(vatOnchangePlan({ vat: 'BAD', stateByTin: byTin, panEntityByName: () => null })).toBe(
      null,
    );
    expect(vatOnchangePlan({ vat: null, stateByTin: byTin, panEntityByName: () => null })).toBe(
      null,
    );
  });
});
