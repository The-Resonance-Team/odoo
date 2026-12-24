import { describe, expect, test } from 'bun:test';

import {
  type BreadcrumbItem,
  buildProfilePageJsonldVals,
  FIND_RESELLERS_LABEL,
  getPartnerBreadcrumbItems,
  type PartnerJsonldInput,
  planPartnerJsonldAppend,
  preparePartnerJsonldVals,
  RESELLERS_COLLECTION,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_partner/models/res_partner.py
//   _prepare_jsonld_vals :29-53, _get_breadcrumb_items :55-60,
//   _build_profilepage_jsonld_vals :62-68, _get_jsonld_dict :70-79.
// No addon test covers it; expected values are transcribed from the source.

const person: PartnerJsonldInput = {
  isCompany: false,
  displayName: "Jack O'Neill",
  partnerUrl: 'https://example.com/partners/jack',
  baseUrl: 'https://example.com',
};

describe('_prepare_jsonld_vals (res_partner.py:29-53)', () => {
  test('a person has the base properties only', () => {
    expect(preparePartnerJsonldVals(person)).toEqual({
      '@type': 'Person',
      '@id': 'https://example.com/partners/jack/#person',
      name: "Jack O'Neill",
      mainEntityOfPage: 'https://example.com/partners/jack',
    });
  });

  test('a company is an Organization', () => {
    const vals = preparePartnerJsonldVals({ ...person, isCompany: true });
    expect(vals['@type']).toBe('Organization');
    expect(vals['@id']).toBe('https://example.com/partners/jack/#organization');
  });

  test('optional properties are added when set', () => {
    expect(
      preparePartnerJsonldVals({
        ...person,
        phone: '+1 202 555 0182',
        email: 'jack@example.com',
        website: 'https://jack.example.com',
        websiteShortDescription: 'A short description',
      }),
    ).toEqual({
      '@type': 'Person',
      '@id': 'https://example.com/partners/jack/#person',
      name: "Jack O'Neill",
      mainEntityOfPage: 'https://example.com/partners/jack',
      telephone: '+1 202 555 0182',
      email: 'jack@example.com',
      url: 'https://jack.example.com',
      description: 'A short description',
    });
  });

  test('empty optional values are omitted', () => {
    const vals = preparePartnerJsonldVals({
      ...person,
      phone: '',
      email: null,
      website: undefined,
      websiteShortDescription: '',
      address: {},
      imageUrl: '',
    });
    expect(Object.keys(vals).sort()).toEqual(['@id', '@type', 'mainEntityOfPage', 'name'].sort());
  });

  test('a non-empty address is kept as given', () => {
    const address = { '@type': 'PostalAddress', addressCountry: 'BE' };
    expect(preparePartnerJsonldVals({ ...person, address }).address).toEqual(address);
  });

  test('the image URL is made absolute with the base URL', () => {
    expect(
      preparePartnerJsonldVals({ ...person, imageUrl: '/web/image/res.partner/7/image_1024' })
        .image,
    ).toBe('https://example.com/web/image/res.partner/7/image_1024');
  });
});

describe('_build_profilepage_jsonld_vals (res_partner.py:62-68)', () => {
  test('the ProfilePage wraps the partner schema at the same URL', () => {
    expect(buildProfilePageJsonldVals(person)).toEqual({
      '@type': 'ProfilePage',
      url: 'https://example.com/partners/jack',
      mainEntity: preparePartnerJsonldVals(person),
    });
  });
});

describe('_get_breadcrumb_items (res_partner.py:55-60)', () => {
  test('the resellers index follows the inherited items', () => {
    const items = getPartnerBreadcrumbItems({
      baseItems: [['Home', '/']],
      isDetailPage: false,
      displayName: "Jack O'Neill",
      websiteUrl: '/partners/jack',
    });
    expect(items).toEqual([
      ['Home', '/'],
      ['Find Resellers', '/partners'],
    ]);
  });

  test('a detail page appends the partner', () => {
    const items = getPartnerBreadcrumbItems({
      baseItems: [['Home', '/']],
      isDetailPage: true,
      displayName: "Jack O'Neill",
      websiteUrl: '/partners/jack',
    });
    expect(items).toEqual([
      ['Home', '/'],
      ['Find Resellers', '/partners'],
      ["Jack O'Neill", '/partners/jack'],
    ]);
  });

  test('the inherited list is not mutated', () => {
    const baseItems: BreadcrumbItem[] = [['Home', '/']];
    getPartnerBreadcrumbItems({
      baseItems,
      isDetailPage: true,
      displayName: 'Jack',
      websiteUrl: '/partners/jack',
    });
    expect(baseItems).toEqual([['Home', '/']]);
    expect(FIND_RESELLERS_LABEL).toBe('Find Resellers');
  });
});

describe('_get_jsonld_dict (res_partner.py:70-79)', () => {
  test('a detail page appends the ProfilePage', () => {
    expect(planPartnerJsonldAppend({ isDetailPage: true, partner: person })).toEqual({
      kind: 'profile-page',
      vals: buildProfilePageJsonldVals(person),
    });
  });

  test('a non-empty list page appends the Resellers CollectionPage arguments', () => {
    expect(planPartnerJsonldAppend({ isDetailPage: false, hasPartner: true })).toEqual({
      kind: 'collection-page',
      collection: {
        name: 'Resellers',
        path: '/partners',
        nameField: 'display_name',
      },
    });
    expect(RESELLERS_COLLECTION.name).toBe('Resellers');
  });

  test('an empty list page appends nothing', () => {
    expect(planPartnerJsonldAppend({ isDetailPage: false, hasPartner: false })).toBeNull();
  });
});
