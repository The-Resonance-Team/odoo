import { describe, expect, test } from 'bun:test';

import { REVEAL_ID_FIELD, getMergeFields, mergeRevealId } from '../index';

// Odoo 20 source: odoo-old/addons/iap_crm/models/crm_lead.py:10-13.
// iap_crm has no Odoo tests, so the cases derive from the source and from
// crm.lead._merge_data (addons/crm/models/crm_lead.py:1460-1508).

describe('REVEAL_ID_FIELD (crm_lead.py:10)', () => {
  test('describes the char field with its label, index mode and null default', () => {
    expect(REVEAL_ID_FIELD).toEqual({
      name: 'reveal_id',
      type: 'char',
      string: 'Reveal ID',
      index: 'btree_not_null',
      default: null,
    });
  });
});

describe('getMergeFields (_merge_get_fields, :12-13)', () => {
  test('appends reveal_id after the inherited merge fields', () => {
    expect(getMergeFields(['name', 'partner_id', 'stage_id'])).toEqual([
      'name',
      'partner_id',
      'stage_id',
      'reveal_id',
    ]);
  });

  test('an empty base list yields only reveal_id', () => {
    expect(getMergeFields([])).toEqual(['reveal_id']);
  });

  test('does not mutate the base list and returns a new array', () => {
    const base = ['name'];
    const merged = getMergeFields(base);
    expect(base).toEqual(['name']);
    expect(merged).not.toBe(base);
  });

  test('keeps a duplicate when the base list already has reveal_id: Odoo concatenates lists', () => {
    expect(getMergeFields(['name', 'reveal_id'])).toEqual(['name', 'reveal_id', 'reveal_id']);
  });
});

describe('mergeRevealId (_merge_data -> _get_first_not_null, crm_lead.py:1478-1501)', () => {
  test('takes the first truthy reveal id in recordset order', () => {
    expect(mergeRevealId(['first', 'second'])).toBe('first');
  });

  test('skips null, undefined and the empty string', () => {
    expect(mergeRevealId([null, undefined, '', 'kept'])).toBe('kept');
  });

  test('a whitespace-only string is truthy in Python and is kept', () => {
    expect(mergeRevealId(['   ', 'next'])).toBe('   ');
  });

  test('returns null when no lead has a reveal id', () => {
    expect(mergeRevealId([null, '', undefined])).toBeNull();
    expect(mergeRevealId([])).toBeNull();
  });
});
