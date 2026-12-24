import { describe, expect, test } from 'bun:test';

import {
  CUSTOMERS_PAGER_SCOPE,
  CUSTOMER_TAG_ORDER,
  REFERENCES_PER_PAGE,
  buildCustomerDomain,
  customerPageState,
  customerTagDomain,
  customersUrl,
  planCustomerDetail,
  type Domain,
} from '../index';

// Odoo source: odoo-old/addons/website_customer/controllers/main.py:16 and
// :64-177.

const BASE_DOMAIN: Domain = [
  ['website_published', '=', true],
  ['assigned_partner_id', '!=', false],
];

describe('constants', () => {
  test('the page size and pager scope are the source values (:16, :137)', () => {
    expect(REFERENCES_PER_PAGE).toBe(20);
    expect(CUSTOMERS_PAGER_SCOPE).toBe(7);
  });

  test('the tag order is classname then name (:143)', () => {
    expect(CUSTOMER_TAG_ORDER).toBe('classname, name ASC');
  });
});

describe('buildCustomerDomain', () => {
  test('the base domain is published and assigned partners (:69)', () => {
    expect(buildCustomerDomain()).toEqual(BASE_DOMAIN);
    expect(buildCustomerDomain({ search: '', tagId: 0 })).toEqual(BASE_DOMAIN);
  });

  test('a search adds two OR prefixes and the three ilike leaves (:70-76)', () => {
    expect(buildCustomerDomain({ search: 'acme' })).toEqual([
      ...BASE_DOMAIN,
      '|',
      '|',
      ['name', 'ilike', 'acme'],
      ['website_description', 'ilike', 'acme'],
      ['industry_id.name', 'ilike', 'acme'],
    ]);
  });

  test('a tag adds an in leaf after the search leaves (:78-81)', () => {
    expect(buildCustomerDomain({ search: 'acme', tagId: 5 })).toEqual([
      ...BASE_DOMAIN,
      '|',
      '|',
      ['name', 'ilike', 'acme'],
      ['website_description', 'ilike', 'acme'],
      ['industry_id.name', 'ilike', 'acme'],
      ['website_tag_ids', 'in', 5],
    ]);
  });
});

describe('customerTagDomain', () => {
  test('published tags of the displayed partners (:143)', () => {
    expect(customerTagDomain([1, 2])).toEqual([
      ['website_published', '=', true],
      ['partner_ids', 'in', [1, 2]],
    ]);
  });

  test('an empty partner list is an empty in value', () => {
    expect(customerTagDomain([])).toEqual([
      ['website_published', '=', true],
      ['partner_ids', 'in', []],
    ]);
  });
});

describe('customersUrl', () => {
  test('the pager URL carries the selected industry and country (:130-134)', () => {
    expect(customersUrl()).toBe('/customers');
    expect(customersUrl(3)).toBe('/customers/industry/3');
    expect(customersUrl(null, 4)).toBe('/customers/country/4');
    expect(customersUrl(3, 4)).toBe('/customers/industry/3/country/4');
  });
});

describe('customerPageState', () => {
  test('the country is only kept when partners were found (:148-149)', () => {
    expect(customerPageState({ countryId: 4, hasPartners: false })).toEqual({
      currentCountryId: 0,
      currentCountryShown: false,
      currentIndustryId: 0,
      currentIndustryShown: false,
      selectedTagId: null,
    });
    expect(customerPageState({ countryId: 4, hasPartners: true })).toEqual({
      currentCountryId: 4,
      currentCountryShown: true,
      currentIndustryId: 0,
      currentIndustryShown: false,
      selectedTagId: null,
    });
  });

  test('the industry is kept regardless of the partners (:151-152)', () => {
    expect(customerPageState({ industryId: 7, hasPartners: false })).toEqual({
      currentCountryId: 0,
      currentCountryShown: false,
      currentIndustryId: 7,
      currentIndustryShown: true,
      selectedTagId: null,
    });
  });

  test('the selected tag is null for 0, like Odoo False (:144)', () => {
    expect(customerPageState({ tagId: 0, hasPartners: true }).selectedTagId).toBeNull();
    expect(customerPageState({ tagId: 9, hasPartners: true }).selectedTagId).toBe(9);
  });
});

describe('planCustomerDetail', () => {
  const base = {
    partnerId: 1,
    partnerExists: true,
    websitePublished: true,
    currentSlug: 'acme-1',
    canonicalSlug: 'acme-1',
  };

  test('an unslugged id renders the details page (:174-176)', () => {
    expect(planCustomerDetail(base)).toEqual({ kind: 'render' });
  });

  test('no id is a 404 (:168-169)', () => {
    expect(planCustomerDetail({ ...base, partnerId: null })).toEqual({ kind: 'notFound' });
  });

  test('a missing or unpublished partner is a 404 (:170-171)', () => {
    expect(planCustomerDetail({ ...base, partnerExists: false })).toEqual({ kind: 'notFound' });
    expect(planCustomerDetail({ ...base, websitePublished: false })).toEqual({ kind: 'notFound' });
  });

  test('a stale slug redirects to the canonical one (:172-173)', () => {
    expect(planCustomerDetail({ ...base, currentSlug: 'old-1' })).toEqual({
      kind: 'redirect',
      location: '/customers/acme-1',
    });
  });
});
