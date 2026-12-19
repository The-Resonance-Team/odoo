import { describe, expect, test } from 'bun:test';

import { HIERARCHY_TYPE_ICONS, hierarchyNodeColor, hierarchyTypeIcon } from '../index';

// Odoo 20 source: odoo-old/addons/contacts/views/contact_views.xml :13 and
// :23. The hierarchy template receives formatted records whose many2one
// raw_value is the id or false
// (odoo/addons/web/static/src/views/card/card_renderer.js getRawValue :24-43).
// The addon has no Odoo unit test for these expressions; expected values are
// transcribed from the template.

describe('hierarchyNodeColor', () => {
  test('an unset commercial partner is color 0', () => {
    expect(hierarchyNodeColor(false as unknown as number)).toBe(0);
    expect(hierarchyNodeColor(null)).toBe(0);
    expect(hierarchyNodeColor(undefined)).toBe(0);
    expect(hierarchyNodeColor(0)).toBe(0);
  });

  test('the first ids map to themselves', () => {
    expect(hierarchyNodeColor(1)).toBe(1);
    expect(hierarchyNodeColor(2)).toBe(2);
    expect(hierarchyNodeColor(11)).toBe(11);
  });

  test('ids wrap every 11 colors', () => {
    expect(hierarchyNodeColor(12)).toBe(1);
    expect(hierarchyNodeColor(22)).toBe(11);
    expect(hierarchyNodeColor(23)).toBe(1);
  });
});

describe('hierarchyTypeIcon', () => {
  test('the type marker icons are the template mapping', () => {
    expect(HIERARCHY_TYPE_ICONS).toEqual({
      invoice: 'description',
      delivery: 'local_shipping',
      other: 'deployed_code',
    });
  });

  test('each mapped type returns its icon', () => {
    expect(hierarchyTypeIcon('invoice')).toBe('description');
    expect(hierarchyTypeIcon('delivery')).toBe('local_shipping');
    expect(hierarchyTypeIcon('other')).toBe('deployed_code');
  });

  test('contact and unknown types have no icon', () => {
    expect(hierarchyTypeIcon('contact')).toBeUndefined();
    expect(hierarchyTypeIcon('')).toBeUndefined();
    expect(hierarchyTypeIcon('unknown')).toBeUndefined();
  });
});
