import { describe, expect, test } from 'bun:test';

import {
  SERVICES_TO_REMOVE,
  hasSubcontractBom,
  isSubcontractSummary,
  quantListViewShowOnHandOnly,
  servicesToRemove,
  showSubcontractorAvailabilities,
  totalColspan,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/static/src/.

describe('mrp_subcontracting javascript helpers', () => {
  // bom_overview_table/mrp_bom_overview_table.js:10-19.
  test('a subcontract route anywhere in the components marks the table', () => {
    expect(hasSubcontractBom({ routeType: 'subcontract' })).toBe(true);
    expect(
      hasSubcontractBom({
        components: [{ routeType: 'manufacture' }, { components: [{ routeType: 'subcontract' }] }],
      }),
    ).toBe(true);
    expect(hasSubcontractBom({ components: [{ routeType: 'buy' }] })).toBe(false);
    expect(hasSubcontractBom({})).toBe(false);
  });

  // mo_overview/mrp_mo_overview.js:5-20.
  test('a subcontracting overview adds one availability column', () => {
    expect(totalColspan(5, true, true)).toBe(6);
    expect(totalColspan(5, true, false)).toBe(5);
    expect(totalColspan(5, false, true)).toBe(5);
    expect(isSubcontractSummary({ isSubcontract: true })).toBe(true);
    expect(isSubcontractSummary({})).toBe(false);
    expect(showSubcontractorAvailabilities(true)).toBe(true);
    expect(showSubcontractorAvailabilities(false)).toBe(false);
  });

  // stock_move_line_x2_many_field.js:6-10.
  test('the subcontracting context shows all quants', () => {
    expect(quantListViewShowOnHandOnly({ mrpSubcontracting: true }, true)).toBe(false);
    expect(quantListViewShowOnHandOnly({}, true)).toBe(true);
    expect(quantListViewShowOnHandOnly({}, false)).toBe(false);
  });

  // subcontracting_portal/main.js:7-25.
  test('only registered portal services are removed', () => {
    expect(SERVICES_TO_REMOVE).toEqual(['menu']);
    expect(servicesToRemove(['menu', 'action'])).toEqual(['menu']);
    expect(servicesToRemove(['action'])).toEqual([]);
  });
});
