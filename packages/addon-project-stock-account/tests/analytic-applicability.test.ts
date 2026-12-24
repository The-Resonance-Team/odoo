import { describe, expect, test } from 'bun:test';

import {
  ANALYTIC_APPLICABILITY_BUSINESS_DOMAIN_ADDITIONS,
  extendAnalyticApplicabilityBusinessDomainSelection,
  getAnalyticApplicabilityOnDelete,
  STOCK_PICKING_BUSINESS_DOMAIN,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_stock_account/models/
// analytic_applicability.py:9-14 (business_domain selection_add and ondelete).

const baseSelection = [{ value: 'general', label: 'Miscellaneous' }] as const;

describe('extendAnalyticApplicabilityBusinessDomainSelection (:9-14)', () => {
  test('stock_picking is appended to the base selection', () => {
    // :10-13: selection_add=[('stock_picking', 'Stock Picking')]
    expect(extendAnalyticApplicabilityBusinessDomainSelection(baseSelection)).toEqual([
      { value: 'general', label: 'Miscellaneous' },
      { value: 'stock_picking', label: 'Stock Picking' },
    ]);
  });

  test('the added entry is the stock picking domain', () => {
    expect(ANALYTIC_APPLICABILITY_BUSINESS_DOMAIN_ADDITIONS).toEqual([
      { value: STOCK_PICKING_BUSINESS_DOMAIN, label: 'Stock Picking' },
    ]);
    expect(STOCK_PICKING_BUSINESS_DOMAIN).toBe('stock_picking');
  });

  test('each call returns a fresh array', () => {
    expect(extendAnalyticApplicabilityBusinessDomainSelection(baseSelection)).not.toBe(
      extendAnalyticApplicabilityBusinessDomainSelection(baseSelection),
    );
  });
});

describe('getAnalyticApplicabilityOnDelete (:12)', () => {
  test('stock_picking cascades', () => {
    // :12: ondelete={'stock_picking': 'cascade'}
    expect(getAnalyticApplicabilityOnDelete('stock_picking')).toBe('cascade');
  });

  test('every other selection_add value keeps the set null default', () => {
    // odoo/orm/fields_selection.py:133-136: ondelete.setdefault(key, 'set null')
    expect(getAnalyticApplicabilityOnDelete('general')).toBe('set null');
    expect(getAnalyticApplicabilityOnDelete('timesheet')).toBe('set null');
  });
});
