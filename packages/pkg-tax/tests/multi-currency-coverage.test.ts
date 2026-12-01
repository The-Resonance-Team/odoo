// multi-currency.json covers the buckets its generator promises (scripts/capture-multi-currency.py), and the
// currencies of every document vector are consistent with `res.currency.decimal_places` (res_currency.py:243-247).
import { describe, expect, test } from 'bun:test';

import { documentFiles, loadDocument } from './vector-files';

describe('multi-currency.json covers each bucket of the generator', () => {
  const file = loadDocument('multi-currency.json');
  const count = (predicate: (c: (typeof file.cases)[number]) => boolean): number =>
    file.cases.filter(predicate).length;
  const foreign = (c: (typeof file.cases)[number]): boolean =>
    c.input.currency.id !== c.input.company.currency.id;

  test('scope, generator and size', () => {
    expect(file.scope).toBe('multi-currency');
    expect(file.generator.name).toBe('multi-currency-random-v1');
    expect(file.generator.seed).toBe(20260172);
    expect(file.cases.length).toBe(200);
    expect(count((c) => c.output.error !== undefined)).toBe(0);
    expect(count((c) => c.input.computeAll)).toBe(0);
  });

  test('each document currency rounding, with a foreign currency and a rate other than 1', () => {
    for (const rounding of [1, 0.1, 0.01, 0.05, 0.001, 0.0001]) {
      expect(count((c) => c.input.currency.rounding === rounding && foreign(c))).toBeGreaterThan(
        15,
      );
    }
    expect(count(foreign)).toBeGreaterThan(150);
    expect(count((c) => c.input.rate !== 1)).toBeGreaterThan(150);
    expect(count((c) => c.input.rate < 1)).toBeGreaterThan(20);
    expect(count((c) => c.input.rate > 1)).toBeGreaterThan(20);
  });

  test('company currencies: the document currency, built-in ones and created ones', () => {
    expect(count((c) => !foreign(c))).toBeGreaterThan(5);
    for (const name of ['USD', 'JPY', 'KWD']) {
      expect(count((c) => c.input.company.currency.name === name)).toBeGreaterThan(10);
    }
    expect(
      count((c) => c.input.company.currency.name.startsWith('Q') && foreign(c)),
    ).toBeGreaterThan(30);
    for (const rounding of [1, 0.1, 0.01, 0.05, 0.001, 0.0001]) {
      expect(count((c) => c.input.company.currency.rounding === rounding)).toBeGreaterThan(5);
    }
  });

  test('methods, modes, line counts and delta distribution', () => {
    for (const method of ['round_globally', 'round_per_line']) {
      expect(count((c) => c.input.company.taxCalculationRoundingMethod === method)).toBeGreaterThan(
        20,
      );
    }
    for (const mode of [false, 'total_excluded', 'total_included']) {
      expect(count((c) => c.input.specialMode === mode)).toBeGreaterThan(10);
    }
    expect(count((c) => c.input.lines.length >= 5)).toBeGreaterThan(10);
    const lines = file.cases.flatMap((c) => c.output.lines ?? []);
    expect(lines.filter((l) => l.deltaTotalExcludedCurrency !== 0).length).toBeGreaterThan(20);
    expect(lines.filter((l) => l.deltaTotalExcluded !== 0).length).toBeGreaterThan(20);
  });
});

describe('every currency of the document vectors has decimalPlaces = ceil(log10(1 / rounding))', () => {
  for (const name of documentFiles) {
    test(name, () => {
      for (const c of loadDocument(name).cases) {
        for (const currency of [c.input.currency, c.input.company.currency]) {
          const { rounding, decimalPlaces } = currency;
          const expected = rounding > 0 && rounding < 1 ? Math.ceil(Math.log10(1 / rounding)) : 0;
          expect({ name: c.name, decimalPlaces }).toEqual({
            name: c.name,
            decimalPlaces: expected,
          });
        }
      }
    });
  }
});
