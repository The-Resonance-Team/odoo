import { describe, expect, test } from 'bun:test';

import {
  REFERENCES_CONTROLLER_LABEL,
  REFERENCES_CONTROLLER_MODULE,
  getSuggestedControllers,
  type SuggestedController,
} from '../index';

// Odoo source: odoo-old/addons/website_customer/models/website.py:10-13.

const BASE: SuggestedController[] = [
  { label: 'Shop', url: '/shop', module: 'website_sale' },
  { label: 'Contact', url: '/contactus', module: 'website' },
];

describe('getSuggestedControllers', () => {
  test('appends the references controller after the existing ones', () => {
    expect(getSuggestedControllers(BASE, '/customers')).toEqual([
      ...BASE,
      { label: 'References', url: '/customers', module: 'website_customer' },
    ]);
  });

  test('uses the caller-resolved references URL', () => {
    expect(getSuggestedControllers([], '/en/customers')).toEqual([
      { label: 'References', url: '/en/customers', module: 'website_customer' },
    ]);
  });

  test('does not mutate the input list', () => {
    getSuggestedControllers(BASE, '/customers');
    expect(BASE).toHaveLength(2);
  });

  test('the label and module are the source tuple values', () => {
    expect(REFERENCES_CONTROLLER_LABEL).toBe('References');
    expect(REFERENCES_CONTROLLER_MODULE).toBe('website_customer');
  });
});
