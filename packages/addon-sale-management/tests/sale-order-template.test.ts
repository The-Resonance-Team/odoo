// Odoo 20 source: odoo-old/addons/sale_management/models/sale_order_template.py.
// Odoo cases: addons/sale_management/tests/test_sale_order_template.py covers
// the company checks (:36-94) and the visibility (:96-139), and
// test_sale_section_templates.py the section quantity/UoM (:140-...).
import { describe, expect, test } from 'bun:test';

import {
  canUnlinkSectionTemplate,
  checkPrepaymentPercent,
  checkTemplateCompany,
  computeCatalogCurrency,
  computeHasProductlessLines,
  computeTemplatePrepaymentPercent,
  computeTemplateRequireSignature,
  computeTemplateUserHasAccess,
  SHARED_TEMPLATE_PRODUCT_ERROR,
} from '../index';

describe('computeTemplateRequireSignature (_compute_require_signature, :85-90)', () => {
  test('the company portal confirmation setting decides', () => {
    expect(computeTemplateRequireSignature(true)).toBe(true);
    expect(computeTemplateRequireSignature(false)).toBe(false);
  });
});

describe('computeTemplatePrepaymentPercent (_compute_prepayment_percent, :92-100)', () => {
  test('the company percent applies only when payment is required', () => {
    expect(
      computeTemplatePrepaymentPercent({ portalConfirmationPay: true, prepaymentPercent: 0.3 }),
    ).toBe(0.3);
    expect(
      computeTemplatePrepaymentPercent({ portalConfirmationPay: false, prepaymentPercent: 0.3 }),
    ).toBe(0);
  });
});

describe('computeTemplateUserHasAccess (_compute_user_has_access, :102-113)', () => {
  const base = {
    shareTemplate: true,
    teamIds: [] as bigint[],
    userInMemberIds: false,
    userInTeamUserIds: false,
    createUid: 1n,
    userId: 9n,
  };

  test('a shared template without teams is visible to everyone', () => {
    expect(computeTemplateUserHasAccess(base)).toBe(true);
  });

  test('a team-restricted template is visible to its members and leaders', () => {
    expect(computeTemplateUserHasAccess({ ...base, teamIds: [5n] })).toBe(false);
    expect(computeTemplateUserHasAccess({ ...base, teamIds: [5n], userInMemberIds: true })).toBe(
      true,
    );
    expect(computeTemplateUserHasAccess({ ...base, teamIds: [5n], userInTeamUserIds: true })).toBe(
      true,
    );
  });

  test('an unshared template is visible to its creator', () => {
    expect(computeTemplateUserHasAccess({ ...base, shareTemplate: false })).toBe(false);
    expect(computeTemplateUserHasAccess({ ...base, shareTemplate: false, createUid: 9n })).toBe(
      true,
    );
  });
});

describe('computeHasProductlessLines (_compute_has_productless_lines, :133-139)', () => {
  test('a line with neither product nor display type counts', () => {
    expect(computeHasProductlessLines([{ productId: 1n, displayType: false }])).toBe(false);
    expect(computeHasProductlessLines([{ productId: null, displayType: 'line_section' }])).toBe(
      false,
    );
    expect(computeHasProductlessLines([{ productId: null, displayType: false }])).toBe(true);
  });
});

describe('checkTemplateCompany (_check_company_id, :143-189)', () => {
  const base = {
    templateCompanyId: 1n,
    restrictedProductCompanyIds: [] as (bigint | null)[],
    authorizedCompanyIds: [1n, 2n],
    templateCompanyDisplayName: 'Main',
    companyDisplayNames: new Map([
      [1n, 'Main'],
      [2n, 'Branch'],
      [3n, 'Other'],
    ]),
  };

  test('no company-restricted product is fine', () => {
    expect(checkTemplateCompany(base)).toEqual({ ok: true });
  });

  test('a shared template cannot hold company-restricted products', () => {
    const result = checkTemplateCompany({
      ...base,
      templateCompanyId: null,
      restrictedProductCompanyIds: [1n],
    });
    expect(result).toEqual({
      ok: false,
      code: 'shared-template',
      message: SHARED_TEMPLATE_PRODUCT_ERROR,
    });
  });

  test('an authorized company product is fine (a branch template may use parent products)', () => {
    expect(checkTemplateCompany({ ...base, restrictedProductCompanyIds: [1n, 2n] })).toEqual({
      ok: true,
    });
  });

  test('one unauthorized company gives the single-company message', () => {
    const result = checkTemplateCompany({ ...base, restrictedProductCompanyIds: [3n] });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('single-company');
      expect(result.message).toContain('products from company (Other)');
    }
  });

  test('several unauthorized companies give the multiple-companies message', () => {
    const result = checkTemplateCompany({
      ...base,
      restrictedProductCompanyIds: [3n, 4n],
      companyDisplayNames: new Map([
        [1n, 'Main'],
        [3n, 'Other'],
        [4n, 'Third'],
      ]),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('multiple-companies');
      expect(result.message).toContain('other companies (Other, Third)');
    }
  });
});

describe('checkPrepaymentPercent (_check_prepayment_percent, :191-197)', () => {
  test('a fraction between 0 and 1 is valid', () => {
    expect(checkPrepaymentPercent(0)).toBeNull();
    expect(checkPrepaymentPercent(0.5)).toBeNull();
    expect(checkPrepaymentPercent(1)).toBeNull();
    expect(checkPrepaymentPercent(-0.1)).toBe('Prepayment percentage must be a valid percentage.');
    expect(checkPrepaymentPercent(1.1)).toBe('Prepayment percentage must be a valid percentage.');
  });
});

describe('canUnlinkSectionTemplate (unlink_section_template, :388-399)', () => {
  test('only a section template unlinks', () => {
    expect(canUnlinkSectionTemplate('section')).toBe(true);
    expect(canUnlinkSectionTemplate('quotation')).toBe(false);
  });
});

describe('computeCatalogCurrency (_get_catalog_currency, :403-405)', () => {
  test('the template currency, then its company, then the current company', () => {
    expect(
      computeCatalogCurrency({
        currencyId: 1n,
        companyCurrencyId: 2n,
        currentCompanyCurrencyId: 3n,
      }),
    ).toBe(1n);
    expect(
      computeCatalogCurrency({
        currencyId: null,
        companyCurrencyId: 2n,
        currentCompanyCurrencyId: 3n,
      }),
    ).toBe(2n);
    expect(
      computeCatalogCurrency({
        currencyId: null,
        companyCurrencyId: null,
        currentCompanyCurrencyId: 3n,
      }),
    ).toBe(3n);
  });
});
