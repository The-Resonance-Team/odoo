import { expect, test } from 'bun:test';
import { gs1DateToDate, gs1DecomposeExtended, parseGs1RulePattern } from '../index';
import type { Gs1BarcodeRuleLike } from '../index';

test('gs1 date to date', () => {
  const d1 = gs1DateToDate('151020');
  expect(d1.getDate()).toBe(20);
  expect(d1.getMonth() + 1).toBe(10);
  expect(d1.getFullYear()).toBe(2015);

  const d2 = gs1DateToDate('520300');
  expect(d2.getDate()).toBe(31);
  expect(d2.getMonth() + 1).toBe(3);
  expect(d2.getFullYear()).toBe(2052);

  const d3 = gs1DateToDate('200200');
  expect(d3.getDate()).toBe(29);
  expect(d3.getMonth() + 1).toBe(2);
  expect(d3.getFullYear()).toBe(2020);

  expect(() => gs1DateToDate('410551')).toThrow();
});

test('gs1 decompose extended 1', () => {
  const nomenclature = {
    isGs1Nomenclature: true,
    gs1SeparatorFnc1: null,
    rules: [
      {
        encoding: 'gs1-128',
        type: 'product',
        pattern: '(01)(\\d{14})',
        name: 'GTIN',
        gs1ContentType: 'identifier' as const,
      },
      {
        encoding: 'gs1-128',
        type: 'product',
        pattern: '(10)([!"%/0-9:?A-Za-z]{0,20})',
        name: 'lot',
        gs1ContentType: 'alpha' as const,
      },
      {
        encoding: 'gs1-128',
        type: 'quantity',
        pattern: '(3102)(\\d{6})',
        name: 'weight',
        gs1ContentType: 'measure' as const,
        gs1DecimalUsage: true,
      },
      {
        encoding: 'gs1-128',
        type: 'pack_date',
        pattern: '(15)(\\d{6})',
        name: 'bbd',
        gs1ContentType: 'date' as const,
      },
    ],
  };
  const code128 = '\x1D01940190976854571033650100138\x1D310200200415131018';
  const res = gs1DecomposeExtended(code128, nomenclature as any);
  expect(res?.length).toBe(4);
  expect(res?.[0].ai).toBe('01');
  expect(res?.[1].ai).toBe('10');
  expect(res?.[2].ai).toBe('3102');
  expect(res?.[2].value).toBe(20.04);
  expect(res?.[3].ai).toBe('15');
  expect((res?.[3].value as Date).getFullYear()).toBe(2013);

  const code2 = '0194019097685457131701193017';
  // need rules for 13 and 30; use default? skip
});
