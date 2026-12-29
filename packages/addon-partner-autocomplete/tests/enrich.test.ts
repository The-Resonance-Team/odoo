import { describe, expect, test } from 'bun:test';

import { extractM2oIds, getFieldToCheck, processEnrichedResponse } from '../index';

describe('getFieldToCheck', () => {
  test('duns first', () => {
    const r = getFieldToCheck(
      { additionalIdentifiers: { DUNS: '123' }, vat: 'V', partnerDomain: 'd.com' },
      ['vat'],
    );
    expect(r).toEqual({ kind: 'duns', value: '123' });
  });
  test('identifier vat', () => {
    const r = getFieldToCheck({ additionalIdentifiers: {}, vat: 'VAT1', partnerDomain: 'd.com' }, [
      'vat',
    ]);
    expect(r).toEqual({ kind: 'identifier', value: 'VAT1' });
  });
  test('additional identifier', () => {
    const r = getFieldToCheck({ additionalIdentifiers: { HR_EN: 'X' }, vat: null }, ['HR_EN']);
    expect(r).toEqual({ kind: 'identifier', value: 'X' });
  });
  test('domain fallback', () => {
    const r = getFieldToCheck({ additionalIdentifiers: {}, vat: null, partnerDomain: 'd.com' }, []);
    expect(r).toEqual({ kind: 'domain', value: 'd.com' });
  });
  test('none', () => {
    expect(
      getFieldToCheck({ additionalIdentifiers: {}, vat: null, partnerDomain: null }, []),
    ).toBeNull();
  });
});

describe('extractM2oIds', () => {
  test('extracts ids', () => {
    const data = { country_id: { id: 5, display_name: 'X' }, state_id: { id: 7 }, city: 'C' };
    expect(extractM2oIds(data, ['country_id', 'state_id'])).toEqual({ country_id: 5, state_id: 7 });
  });
  test('missing becomes nothing', () => {
    expect(extractM2oIds({}, ['country_id'])).toEqual({});
  });
});

describe('processEnrichedResponse', () => {
  test('credit error', () => {
    const r = processEnrichedResponse({ data: { name: 'A' }, credit_error: true }, null);
    expect(r.error).toBe(true);
    expect(r.error_message).toBe('Insufficient Credit');
    expect(r.name).toBe('A');
  });
  test('error', () => {
    const r = processEnrichedResponse({ data: { name: 'A' }, error: true }, null);
    expect(r.error_message).toBe('Unable to enrich company (no credit was consumed).');
  });
  test('transport error', () => {
    const r = processEnrichedResponse({ data: { name: 'A' } }, 'boom');
    expect(r.error_message).toBe('boom');
  });
  test('no data', () => {
    const r = processEnrichedResponse(null, null);
    expect(r).toEqual({});
  });
});
