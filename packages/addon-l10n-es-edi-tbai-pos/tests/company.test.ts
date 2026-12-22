import { describe, expect, it } from 'bun:test';

import { posDataFields, posEdiMode } from '../index';

describe('posDataFields', () => {
  it('appends the TicketBAI flag to the super fields', () => {
    expect(posDataFields(['name', 'country_id'])).toEqual([
      'name',
      'country_id',
      'l10n_es_tbai_is_enabled',
    ]);
  });

  it('returns a new list and leaves the input untouched', () => {
    const fields = ['name'];
    expect(posDataFields(fields)).not.toBe(fields);
    expect(fields).toEqual(['name']);
  });
});

describe('posEdiMode', () => {
  it('uses tbai when TicketBAI is enabled, whatever the super value', () => {
    expect(posEdiMode(true, false)).toBe('tbai');
    expect(posEdiMode(true, 'verifactu' as const)).toBe('tbai');
  });

  it('keeps the super value when TicketBAI is disabled', () => {
    expect(posEdiMode(false, false)).toBe(false);
    expect(posEdiMode(false, 'verifactu' as const)).toBe('verifactu');
  });
});
