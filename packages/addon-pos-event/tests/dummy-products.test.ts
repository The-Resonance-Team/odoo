import { describe, expect, test } from 'bun:test';

import {
  computeProductTemplateCanBeDisplayed,
  computeProductTemplateEventIdValue,
  planDummyEventProducts,
} from '../sale';

// Odoo 20 source: odoo-old/addons/pos_event/static/src/app/utils/event_util.js
// createDummyProductForEvents (pinned 67611077d3ee) :26-59, its Odoo unit
// test services/pos_store.test.js, and product_template.js:4-20.

describe('createDummyProductForEvents (event_util.js:26-59)', () => {
  test('creates one dummy product per event that has ticket products', () => {
    const plan = planDummyEventProducts([
      {
        id: 1,
        name: 'Odoo Community Days',
        eventTicketIds: [
          {
            product: {
              id: 101,
              posCategIds: [7],
              taxIds: [3],
              productTmplId: 501,
            },
          },
          {
            product: {
              id: 102,
              posCategIds: [7, 8],
              taxIds: [3],
              productTmplId: 502,
            },
          },
        ],
      },
      { id: 2, name: 'No Products', eventTicketIds: [{ product: null }] },
      {
        id: 3,
        name: 'Second Event',
        eventTicketIds: [],
      },
    ]);
    expect(plan.products).toEqual([
      {
        id: 'dummy_1',
        availableInPos: true,
        displayName: 'Odoo Community Days',
        name: 'Odoo Community Days',
        posCategIds: [
          ['link', 7],
          ['link', 7],
          ['link', 8],
        ],
        taxIds: [
          ['link', 3],
          ['link', 3],
        ],
        eventId: 1,
      },
    ]);
    expect(plan.disabledTemplateIds).toEqual([501, 502]);
  });

  test('disabled original templates are unique and skip events without ticket products', () => {
    const plan = planDummyEventProducts([
      {
        id: 1,
        name: 'Event',
        eventTicketIds: [
          { product: { id: 1, posCategIds: [], taxIds: [], productTmplId: 9 } },
          { product: { id: 2, posCategIds: [], taxIds: [], productTmplId: 9 } },
          { product: { id: 3, posCategIds: [], taxIds: [], productTmplId: null } },
        ],
      },
      {
        id: 2,
        name: 'Skipped',
        eventTicketIds: [{ product: null }],
      },
    ]);
    expect(plan.products).toHaveLength(1);
    expect(plan.disabledTemplateIds).toEqual([9]);
  });
});

describe('product_template.js:4-20', () => {
  test('event products are always displayed and the setter stores the event id', () => {
    expect(computeProductTemplateCanBeDisplayed(true, false)).toBe(true);
    expect(computeProductTemplateCanBeDisplayed(false, false)).toBe(false);
    expect(computeProductTemplateCanBeDisplayed(false, true)).toBe(true);
    expect(computeProductTemplateEventIdValue({ id: 5 })).toBe(5);
    expect(computeProductTemplateEventIdValue(null)).toBeUndefined();
  });
});
