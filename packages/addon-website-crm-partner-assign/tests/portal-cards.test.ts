// Odoo 20 source: odoo-old/addons/website_crm_partner_assign/models/
//   portal_entry.py :7-15, website.py :10-13
import { describe, expect, test } from 'bun:test';

import {
  appendResellerSuggestedController,
  filterVisiblePortalCards,
  RESELLER_SUGGESTED_CONTROLLER,
} from '../index';

describe('filterVisiblePortalCards (_filter_visible_portal_cards :7-15)', () => {
  const base = {
    entryIds: [1n, 2n, 3n],
    visibleEntryIds: [1n, 2n],
    opportunityEntryId: 2n,
    partnerGradeId: null,
    commercialPartnerGradeId: null,
  };

  test('a graded partner sees the opportunities card', () => {
    expect(filterVisiblePortalCards({ ...base, partnerGradeId: 4n })).toEqual([1n, 2n]);
    expect(filterVisiblePortalCards({ ...base, commercialPartnerGradeId: 4n })).toEqual([1n, 2n]);
  });

  test('an ungraded partner loses the opportunities card', () => {
    expect(filterVisiblePortalCards(base)).toEqual([1n]);
  });

  test('the card is added even when the parent did not show it', () => {
    expect(
      filterVisiblePortalCards({
        ...base,
        visibleEntryIds: [1n],
        partnerGradeId: 4n,
      }),
    ).toEqual([1n, 2n]);
  });

  test('no opportunity entry, or one outside self, changes nothing', () => {
    expect(filterVisiblePortalCards({ ...base, opportunityEntryId: null })).toEqual([1n, 2n]);
    expect(filterVisiblePortalCards({ ...base, entryIds: [1n, 3n] })).toEqual([1n, 2n]);
  });
});

describe('appendResellerSuggestedController (get_suggested_controllers :10-13)', () => {
  test('the reseller controller is appended after the parent ones', () => {
    const parent = [{ label: 'Parent', url: '/parent', module: 'parent' }];
    expect(appendResellerSuggestedController(parent)).toEqual([
      { label: 'Parent', url: '/parent', module: 'parent' },
      { label: 'Resellers', url: '/partners', module: 'website_crm_partner_assign' },
    ]);
    expect(parent).toHaveLength(1);
  });

  test("the constant carries Odoo's English label and module", () => {
    expect(RESELLER_SUGGESTED_CONTROLLER.label).toBe('Resellers');
    expect(RESELLER_SUGGESTED_CONTROLLER.module).toBe('website_crm_partner_assign');
  });
});
