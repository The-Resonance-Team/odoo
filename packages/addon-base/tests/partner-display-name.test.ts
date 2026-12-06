import { describe, expect, test } from 'bun:test';
import {
  computePartnerCategoryDisplayName,
  computePartnerDisplayName,
  getPartnerCompleteName,
} from '@odoo/addon-base';
import type { PartnerCategoryNode } from '@odoo/addon-base';

// Odoo 20 source: odoo/addons/base/models/res_partner.py.
// _get_complete_name: :473-485, _compute_display_name: :1164-1201,
// ResPartnerCategory._compute_display_name: :248-259.

describe('getPartnerCompleteName', () => {
  test('named root company keeps its name', () => {
    const name = getPartnerCompleteName({
      name: 'Azure Interior',
      type: 'contact',
      isCompany: true,
      parentId: null,
    });
    expect(name).toBe('Azure Interior');
  });

  test('named contact is prefixed by its commercial company', () => {
    // res_partner.py:483-484: f"{commercial_company_name or parent.name}, {name}".
    expect(
      getPartnerCompleteName({
        name: 'John Doe',
        type: 'invoice',
        isCompany: false,
        parentId: 1n,
        parentName: 'Azure Interior',
        commercialCompanyName: 'Azure Interior',
      }),
    ).toBe('Azure Interior, John Doe');
  });

  test('unnamed delivery contact falls back to the type description', () => {
    // res_partner.py:479-482 with _complete_name_displayed_types (:283).
    expect(
      getPartnerCompleteName({
        name: null,
        type: 'delivery',
        isCompany: false,
        parentId: 1n,
        parentName: 'Azure Interior',
      }),
    ).toBe('Azure Interior, Delivery');
  });

  test('unnamed contact type is not displayed as a fallback', () => {
    // 'contact' is not in _complete_name_displayed_types, so the name stays empty.
    expect(
      getPartnerCompleteName({
        name: null,
        type: 'contact',
        isCompany: false,
        parentId: 1n,
        parentName: 'Azure Interior',
      }),
    ).toBe('Azure Interior,');
  });

  test('unnamed root partner has an empty complete name', () => {
    expect(
      getPartnerCompleteName({ name: null, type: 'contact', isCompany: false, parentId: null }),
    ).toBe('');
  });

  test('company child does not get the parent prefix', () => {
    // res_partner.py:483: the prefix is only for not is_company.
    expect(
      getPartnerCompleteName({
        name: 'Subsidiary',
        type: 'contact',
        isCompany: true,
        parentId: 1n,
        parentName: 'Parent',
      }),
    ).toBe('Subsidiary');
  });

  test('hideCompany suppresses the prefix but keeps the type fallback', () => {
    expect(
      getPartnerCompleteName(
        { name: '', type: 'invoice', isCompany: false, parentId: 1n, parentName: 'Azure' },
        { hideCompany: true },
      ),
    ).toBe('Invoice');
  });

  test('caller-supplied type descriptions replace the English defaults', () => {
    expect(
      getPartnerCompleteName(
        { name: '', type: 'delivery', isCompany: false, parentId: 1n, parentName: 'Azure' },
        { typeDescriptions: { delivery: 'Livraison' } },
      ),
    ).toBe('Azure, Livraison');
  });
});

describe('computePartnerDisplayName', () => {
  test('named partner without context shows the complete name', () => {
    expect(
      computePartnerDisplayName({
        id: 7n,
        name: 'Azure Interior',
        type: 'contact',
        isCompany: true,
        parentId: null,
      }),
    ).toBe('Azure Interior');
  });

  test('showDbId appends the database id', () => {
    // res_partner.py:1185-1186.
    expect(
      computePartnerDisplayName(
        { id: 7n, name: 'Azure Interior', type: 'contact', isCompany: true },
        { showDbId: true },
      ),
    ).toBe('Azure Interior (7)');
  });

  test('showEmail appends the email in angle brackets', () => {
    // res_partner.py:1187-1188.
    expect(
      computePartnerDisplayName(
        { id: 7n, name: 'Azure Interior', email: 'info@example.com' },
        { showEmail: true },
      ),
    ).toBe('Azure Interior <info@example.com>');
  });

  test('showAddress appends the address on a new line', () => {
    // res_partner.py:1189-1190.
    expect(
      computePartnerDisplayName(
        { id: 7n, name: 'Azure Interior', address: '123 Main St\nSpringfield' },
        { showAddress: true },
      ),
    ).toBe('Azure Interior\n123 Main St\nSpringfield');
  });

  test('showIdentifier appends the resolved identifier', () => {
    // res_partner.py:1192-1197; the legal-entity identifier resolution is the caller's.
    expect(
      computePartnerDisplayName(
        { id: 7n, name: 'Azure Interior', identifier: 'US123' },
        { showIdentifier: true },
      ),
    ).toBe('Azure Interior - US123');
    expect(
      computePartnerDisplayName(
        { id: 7n, name: 'Azure Interior', address: 'Main St', identifier: 'US123' },
        { showAddress: true, showIdentifier: true },
      ),
    ).toBe('Azure Interior\nMain St\n US123');
  });

  test('formatted display name uses the parent and tab-dash form', () => {
    // res_partner.py:1173-1177.
    expect(
      computePartnerDisplayName(
        { id: 7n, name: 'John', type: 'invoice', parentId: 1n, parentName: 'Azure' },
        { formattedDisplayName: true },
      ),
    ).toBe('Azure \t --John--');
  });

  test('formatted display name of an unnamed partner falls back to its type', () => {
    expect(
      computePartnerDisplayName(
        { id: 7n, name: null, type: 'delivery', parentId: 1n, parentName: 'Azure' },
        { formattedDisplayName: true },
      ),
    ).toBe('Azure \t --Delivery--');
  });

  test('formatted display name prefers email over the database id', () => {
    // res_partner.py:1178-1182: show_email is an elif branch over partner_show_db_id.
    expect(
      computePartnerDisplayName(
        { id: 7n, name: 'John', email: 'john@example.com' },
        { formattedDisplayName: true, showEmail: true, showDbId: true },
      ),
    ).toBe('John \t --john@example.com--');
    expect(
      computePartnerDisplayName(
        { id: 7n, name: 'John', email: 'john@example.com' },
        { formattedDisplayName: true, showDbId: true },
      ),
    ).toBe('John \t --7--');
  });

  test('extra empty lines are collapsed and the result stripped', () => {
    // res_partner.py:1199-1201.
    expect(
      computePartnerDisplayName(
        { id: 7n, name: 'Azure Interior', address: '' },
        { showAddress: true },
      ),
    ).toBe('Azure Interior');
  });
});

describe('computePartnerCategoryDisplayName', () => {
  test('joins the category chain root first', () => {
    // res_partner.py:248-259 (ResPartnerCategory._compute_display_name).
    const root = { name: 'Root' };
    const main = { name: 'Main', parent: root };
    expect(computePartnerCategoryDisplayName({ name: 'Sub', parent: main })).toBe(
      'Root / Main / Sub',
    );
  });

  test('an unnamed category contributes an empty segment', () => {
    // res_partner.py:251: names.append(current.name or "").
    const root = { name: 'Root' };
    const unnamed = { name: null, parent: root };
    expect(computePartnerCategoryDisplayName({ name: 'Sub', parent: unnamed })).toBe(
      'Root /  / Sub',
    );
  });

  test('a recursive category hierarchy fails closed', () => {
    const first: { name: string; parent?: PartnerCategoryNode } = { name: 'First' };
    const second: PartnerCategoryNode = { name: 'Second', parent: first };
    first.parent = second;
    expect(() => computePartnerCategoryDisplayName(first)).toThrow(
      'recursive Partner category hierarchy',
    );
  });
});
