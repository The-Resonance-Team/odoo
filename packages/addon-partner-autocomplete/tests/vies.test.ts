import { describe, expect, test } from 'bun:test';

import { parseViesResult } from '../index';

describe('parseViesResult', () => {
  test('parses address', () => {
    const vies = {
      name: 'Acme',
      valid: true,
      address: 'Street 1\n1000 City',
      countryCode: 'BE',
    };
    const res = parseViesResult(vies as any, 'BE123') as any[];
    expect(res).toHaveLength(1);
    expect(res[0].name).toBe('Acme');
    expect(res[0].street).toBe('Street 1');
    expect(res[0].zip).toBe('1000');
    expect(res[0].city).toBe('City');
    expect(res[0].country_code).toBe('BE');
  });
  test('invalid returns empty', () => {
    expect(parseViesResult({ name: '---', valid: true, address: 'x' } as any, 'x')).toEqual([]);
    expect(parseViesResult(null, 'x')).toEqual([]);
  });
  test('zip_city_record split', () => {
    const vies = { name: 'N', valid: true, address: 'A\nB\n2000 Town', countryCode: 'DE' };
    const res = parseViesResult(vies as any, 'V') as any[];
    expect(res[0].street2).toBe('B');
  });
});
