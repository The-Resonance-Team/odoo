import { describe, expect, test } from 'bun:test';

import {
  AFIP_POS_SYSTEMS,
  L10nArError,
  afipPosSystemValue,
  isArPos,
  journalCodes,
  journalLetter,
  posNumberError,
  purchasePosSystemErrors,
  shortNameForPos,
} from '@odoo/addon-l10n-ar';

describe('ARCA POS journals (account_journal.py:29-48)', () => {
  test('a POS journal is an AR sales journal using documents', () => {
    expect(isArPos({ countryCode: 'AR', journalType: 'sale', useDocuments: true })).toBe(true);
    expect(isArPos({ countryCode: 'AR', journalType: 'purchase', useDocuments: true })).toBe(false);
    expect(isArPos({ countryCode: 'AR', journalType: 'sale', useDocuments: false })).toBe(false);
    expect(isArPos({ countryCode: 'US', journalType: 'sale', useDocuments: true })).toBe(false);
  });

  test('the seven POS systems and the is_pos-and-current compute', () => {
    expect(AFIP_POS_SYSTEMS.map((system) => system.value)).toEqual([
      'II_IM',
      'RLI_RLM',
      'BFERCEL',
      'FEERCELP',
      'FEERCEL',
      'CPERCEL',
      'CF',
    ]);
    expect(afipPosSystemValue(true, 'II_IM')).toBe('II_IM');
    expect(afipPosSystemValue(false, 'II_IM')).toBe(false);
    expect(afipPosSystemValue(true, null)).toBe(false);
  });
});

describe('journal letters (account_journal.py:50-96)', () => {
  test('POS journals issue, other journals receive', () => {
    expect(journalLetter({ isPos: true, companyResponsibilityCode: '1' })).toEqual([
      'A',
      'B',
      'E',
      'M',
    ]);
    expect(journalLetter({ isPos: false, companyResponsibilityCode: '1' })).toEqual([
      'A',
      'B',
      'C',
      'E',
      'M',
      'I',
    ]);
    expect(journalLetter({ isPos: true, companyResponsibilityCode: '4' })).toEqual(['C', 'E']);
    expect(journalLetter({ isPos: true, companyResponsibilityCode: '8' })).toEqual(['I']);
  });

  test('a counterpart narrows the letters to the intersection', () => {
    // Issuing RI meeting a receiving Exento: issued[1] ∩ received[4].
    expect(
      journalLetter({
        isPos: true,
        companyResponsibilityCode: '1',
        counterpartResponsibilityCode: '4',
      }),
    ).toEqual(['B']);
    // Receiving RI meeting an issuing Exento: received[1] ∩ issued[4].
    expect(
      journalLetter({
        isPos: false,
        companyResponsibilityCode: '1',
        counterpartResponsibilityCode: '4',
      }),
    ).toEqual(['C', 'E']);
  });

  test('requires a company responsibility and a known code', () => {
    const missing = (() => {
      try {
        journalLetter({ isPos: true, companyResponsibilityCode: null });
      } catch (error) {
        return error as L10nArError;
      }
      throw new Error('expected a throw');
    })();
    expect(missing.code).toBe('missing_company_responsibility');
    expect(() => journalLetter({ isPos: true, companyResponsibilityCode: '99' })).toThrow(
      L10nArError,
    );
  });
});

describe('journal document type domains (account_journal.py:98-140)', () => {
  test('sale journals without POS use the no-POS documents plus grain settlements', () => {
    const domain = journalCodes({ journalType: 'sale', isPos: false, posSystem: null });
    expect(domain.operator).toBe('in');
    expect(domain.codes).toContain('23');
    expect(domain.codes).toContain('331');
  });

  test('purchase journals switch on the POS system', () => {
    expect(
      journalCodes({ journalType: 'purchase', isPos: true, posSystem: 'II_IM' }).codes,
    ).toContain('331');
    expect(journalCodes({ journalType: 'purchase', isPos: true, posSystem: 'RAW_MAW' })).toEqual({
      operator: 'in',
      codes: ['60', '61'],
    });
    const notIn = journalCodes({ journalType: 'purchase', isPos: true, posSystem: 'FEERCEL' });
    expect(notIn.operator).toBe('not in');
    expect(notIn.codes).toContain('23');
  });

  test('sale POS journals follow their system', () => {
    const preprinted = journalCodes({ journalType: 'sale', isPos: true, posSystem: 'II_IM' });
    expect(preprinted.codes).toContain('19'); // export invoices
    expect(preprinted.codes).toContain('51'); // invoice M
    expect(preprinted.codes).toContain('4'); // receipts
    expect(preprinted.codes).not.toContain('201'); // no MiPyME on pre-printed
    expect(
      journalCodes({ journalType: 'sale', isPos: true, posSystem: 'RLI_RLM' }).codes,
    ).toContain('201');
    expect(journalCodes({ journalType: 'sale', isPos: true, posSystem: 'FEERCEL' })).toEqual({
      operator: 'in',
      codes: ['19', '20', '21'],
    });
    expect(journalCodes({ journalType: 'sale', isPos: true, posSystem: 'CF' }).codes).toContain(
      '81',
    );
  });
});

describe('journal checks', () => {
  test('a purchase POS journal only accepts pre-printed, online or electronic', () => {
    const messages = purchasePosSystemErrors([
      { id: 7, isPos: true, journalType: 'purchase', posSystem: 'FEERCEL' },
      { id: 8, isPos: true, journalType: 'purchase', posSystem: 'II_IM' },
      { id: 9, isPos: false, journalType: 'purchase', posSystem: 'FEERCEL' },
    ]);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('FEERCEL');
    expect(messages[0]).toContain('purchase journal (id 7)');
  });

  test('a POS number is 1..99999', () => {
    expect(posNumberError(0, true)).toBe('Please define an ARCA POS number');
    expect(posNumberError(100000, true)).toBe(
      'Please define a valid ARCA POS number (5 digits max)',
    );
    expect(posNumberError(5, true)).toBeNull();
    expect(posNumberError(0, false)).toBeNull();
  });

  test('the journal code is the 5-digit POS number for sales', () => {
    expect(shortNameForPos({ journalType: 'sale', posNumber: 1 })).toBe('00001');
    expect(shortNameForPos({ journalType: 'sale', posNumber: 12345 })).toBe('12345');
    expect(shortNameForPos({ journalType: 'purchase', posNumber: 1 })).toBeNull();
    expect(shortNameForPos({ journalType: 'sale', posNumber: 0 })).toBeNull();
  });
});
