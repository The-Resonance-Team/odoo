import { describe, expect, test } from 'bun:test';

import {
  floatRoundHalfUp,
  l10nArAmounts,
  l10nArVatLines,
  taxGroupIdsToExcludeForReport,
} from '@odoo/addon-l10n-ar';

describe('floatRoundHalfUp (odoo/tools/float_utils.py:72-130)', () => {
  test('rounds halves away from zero, correcting IEEE-754 ties', () => {
    expect(floatRoundHalfUp(2.675)).toBe(2.68);
    expect(floatRoundHalfUp(-2.675)).toBe(-2.68);
    expect(floatRoundHalfUp(1.005)).toBe(1.01);
    expect(floatRoundHalfUp(1.004)).toBe(1);
    expect(floatRoundHalfUp(0)).toBe(0);
    expect(floatRoundHalfUp(10.235)).toBe(10.24);
  });
});

describe('l10nArAmounts (account_move.py:302-423)', () => {
  const aggregations = {
    haveVatAfipCode: [
      { key: true, baseAmountCurrency: 1000, taxAmountCurrency: 210 },
      { key: false, baseAmountCurrency: 100, taxAmountCurrency: 5 },
    ],
    haveVatAfipNot012: [{ key: true, baseAmountCurrency: 1000, taxAmountCurrency: 210 }],
    vatAfipCode: [
      { key: '2', baseAmountCurrency: 50, taxAmountCurrency: 0 },
      { key: '1', baseAmountCurrency: 30, taxAmountCurrency: 0 },
    ],
    tributeAfipCode: [
      { key: '07', baseAmountCurrency: 0, taxAmountCurrency: 30 },
      { key: '08', baseAmountCurrency: 0, taxAmountCurrency: 40 },
      { key: '04', baseAmountCurrency: 0, taxAmountCurrency: 300 },
      { key: '99', baseAmountCurrency: 0, taxAmountCurrency: 100 },
      { key: '06', baseAmountCurrency: 0, taxAmountCurrency: 10 },
    ],
    inProfitsGroup: [{ key: true, baseAmountCurrency: 0, taxAmountCurrency: 25 }],
    tribute09NonProfit: [{ key: true, baseAmountCurrency: 0, taxAmountCurrency: 15 }],
  };

  test('maps each aggregation to its ARCA amount', () => {
    expect(l10nArAmounts(aggregations)).toEqual({
      vatAmount: 210,
      vatTaxableAmount: 1000,
      vatExemptBaseAmount: 50,
      vatUntaxedBaseAmount: 30,
      notVatTaxesAmount: 5,
      iibbPercAmount: 30,
      munPercAmount: 40,
      internTaxAmount: 300,
      otherTaxesAmount: 100,
      profitsPercAmount: 25,
      vatPercAmount: 10,
      otherPercAmount: 0,
      tribute09NonProfit: 15,
    });
  });

  test('a letter C document reports its untaxed amount as VAT taxable', () => {
    expect(l10nArAmounts(aggregations, { letter: 'C', amountUntaxed: 500 }).vatTaxableAmount).toBe(
      500,
    );
  });

  test('a refund with a shared ARCA code turns every amount negative', () => {
    const result = l10nArAmounts(aggregations, { refund: true, documentTypeCode: '60' });
    expect(result.vatAmount).toBe(-210);
    expect(result.vatTaxableAmount).toBe(-1000);
    expect(result.otherTaxesAmount).toBe(-100);
    expect(result.tribute09NonProfit).toBe(-15);
    // A non-shared code keeps the sign.
    expect(l10nArAmounts(aggregations, { refund: true, documentTypeCode: '61' }).vatAmount).toBe(
      210,
    );
  });

  test('rounds each amount to two decimals', () => {
    const result = l10nArAmounts({
      ...aggregations,
      haveVatAfipCode: [{ key: true, baseAmountCurrency: 0, taxAmountCurrency: 0.005 }],
    });
    expect(result.vatAmount).toBe(0.01);
  });
});

describe('l10nArVatLines (account_move.py:425-454)', () => {
  const rows = [
    { key: '5', baseAmountCurrency: 1000, taxAmountCurrency: 210 },
    { key: '4', baseAmountCurrency: 100, taxAmountCurrency: 10.5 },
    { key: '0', baseAmountCurrency: 50, taxAmountCurrency: 0 },
    { key: '1', baseAmountCurrency: 20, taxAmountCurrency: 0 },
    { key: '2', baseAmountCurrency: 10, taxAmountCurrency: 0 },
    { key: '3', baseAmountCurrency: 10, taxAmountCurrency: 0 },
    { key: '5', baseAmountCurrency: 0, taxAmountCurrency: 0 },
  ];

  test('exports only taxed VAT codes, omitting cancelled amounts and zeroing code 3', () => {
    expect(l10nArVatLines(rows)).toEqual([
      { Id: '5', BaseImp: 1000, Importe: 210 },
      { Id: '4', BaseImp: 100, Importe: 10.5 },
      { Id: '3', BaseImp: 10, Importe: 0 },
    ]);
  });

  test('a refund with a shared code is exported negative', () => {
    expect(
      l10nArVatLines([{ key: '5', baseAmountCurrency: 100, taxAmountCurrency: 21 }], {
        refund: true,
        documentTypeCode: '60',
      }),
    ).toEqual([{ Id: '5', BaseImp: -100, Importe: -21 }]);
    expect(
      l10nArVatLines([{ key: '5', baseAmountCurrency: 100, taxAmountCurrency: 21 }], {
        refund: true,
        documentTypeCode: '61',
      }),
    ).toEqual([{ Id: '5', BaseImp: 100, Importe: 21 }]);
  });
});

describe('tax groups removed from the printed report (account_move.py:481-510)', () => {
  const groups = [
    { id: 1, vatAfipCode: '5' },
    { id: 2, tributeAfipCode: '07' },
    { id: 3, tributeAfipCode: '04' },
    { id: 4, vatAfipCode: null, tributeAfipCode: null },
  ];

  test('VAT and other national taxes always, IIBB perceptions only on transparency documents', () => {
    expect(
      taxGroupIdsToExcludeForReport({ taxGroups: groups, transparencyDocument: true }),
    ).toEqual([1, 2, 3]);
    expect(
      taxGroupIdsToExcludeForReport({ taxGroups: groups, transparencyDocument: false }),
    ).toEqual([1, 3]);
  });
});
