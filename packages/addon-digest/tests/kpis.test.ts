import { describe, expect, test } from 'bun:test';

import {
  buildKpiDomain,
  buildKpiIconUrl,
  getAllKpiFields,
  getCompanyField,
  getKpiCustomSettings,
  ODOO_ICONS_CDN_URL,
  OVERRIDDEN_ICON_BY_MODULE,
  planKpiReadGroup,
  resolveKpiValue,
  sortKpiFields,
} from '../index';

// Odoo 20 source: odoo-old/addons/digest/models/digest.py (pinned
// 67611077d3ee):282-364 and :449-532. Odoo test cases:
// odoo-old/addons/digest/tests/test_digest.py and tests/common.py.

const DATE_WINDOW = {
  dateField: 'create_date',
  start: '2024-02-13 13:30:00',
  end: '2024-02-14 13:30:00',
} as const;

const START = ['create_date', '>=', '2024-02-13 13:30:00'] as const;
const END = ['create_date', '<', '2024-02-14 13:30:00'] as const;

describe('getAllKpiFields (_get_all_kpi_fields, :496-499)', () => {
  // Odoo test: test_digest_custom_kpi_studio expects the Studio boolean KPI
  // and not its _value companion.
  test('keeps the boolean KPI fields including Studio ones', () => {
    expect(
      getAllKpiFields([
        { name: 'kpi_mail_message_total', type: 'boolean' },
        { name: 'x_kpi_foo', type: 'boolean' },
        { name: 'x_studio_kpi_custom_partner', type: 'boolean' },
        { name: 'kpi_mail_message_total_value', type: 'integer' },
        { name: 'active', type: 'boolean' },
        { name: 'name', type: 'char' },
      ]),
    ).toEqual(['kpi_mail_message_total', 'x_kpi_foo', 'x_studio_kpi_custom_partner']);
  });
});

describe('getKpiCustomSettings (_get_kpi_custom_settings, :501-532)', () => {
  test('the action links embed the menu ids', () => {
    const settings = getKpiCustomSettings({ administrationMenuId: 100n, discussMenuId: 200n });
    expect(settings.kpiAction).toEqual({
      kpi_res_users_connected: 'base.action_res_users?menu_id=100',
      kpi_mail_message_total: 'mail.action_discuss?menu_id=200',
    });
  });

  test('the module overrides, sequences and cross-company set', () => {
    const settings = getKpiCustomSettings({ administrationMenuId: 100n, discussMenuId: 200n });
    expect(settings.kpiModule).toEqual({
      kpi_mail_message_total: 'mail',
      kpi_res_users_connected: 'base',
    });
    expect(settings.kpiSequence).toEqual({
      kpi_mail_message_total: 15500,
      kpi_res_users_connected: 15505,
    });
    expect([...settings.isCrossCompany]).toEqual(['kpi_mail_message_total']);
  });
});

describe('buildKpiIconUrl (_compute_kpis icons, :311-316)', () => {
  // Odoo test: test_digest_custom_kpi_studio expects the base icon fallback.
  test('a module icon comes from the CDN', () => {
    expect(buildKpiIconUrl('mail', '/mail/static/description/icon.png')).toBe(
      `${ODOO_ICONS_CDN_URL}/mail/static/description/icon.png`,
    );
  });

  test('base is overridden with the settings icon', () => {
    expect(OVERRIDDEN_ICON_BY_MODULE.base).toBe('/base/static/description/settings.png');
    expect(buildKpiIconUrl('base', '/base/static/description/icon.png')).toBe(
      `${ODOO_ICONS_CDN_URL}/base/static/description/settings.png`,
    );
  });

  test('no module or no module icon falls back to the base icon', () => {
    expect(buildKpiIconUrl(null)).toBe(`${ODOO_ICONS_CDN_URL}/base/static/description/icon.png`);
    expect(buildKpiIconUrl('unknown', null)).toBe(
      `${ODOO_ICONS_CDN_URL}/base/static/description/icon.png`,
    );
  });
});

describe('sortKpiFields (_compute_kpis sort, :318-319)', () => {
  test('the sequence order wins, unknown fields last', () => {
    expect(sortKpiFields(['a', 'b', 'c'], { b: 1, a: 2 }, {})).toEqual(['b', 'a', 'c']);
  });

  test('equal sequences sort by module name', () => {
    // Odoo sorts by `module or ''`, so a field without module comes first.
    expect(sortKpiFields(['x', 'y', 'z'], {}, { x: 'mail', y: 'base', z: null })).toEqual([
      'z',
      'y',
      'x',
    ]);
  });

  test('equal keys keep the field order', () => {
    expect(sortKpiFields(['second', 'first'], {}, {})).toEqual(['second', 'first']);
  });
});

describe('getCompanyField (_get_company_field, :492-494)', () => {
  test('users use company_ids, other models company_id', () => {
    expect(getCompanyField('res.users')).toBe('company_ids');
    expect(getCompanyField('mail.message')).toBe('company_id');
  });
});

describe('buildKpiDomain (_calculate_kpi domain, :455-475)', () => {
  test('the date window only', () => {
    expect(
      buildKpiDomain({
        ...DATE_WINDOW,
        companyField: 'company_id',
        companyIds: [1n],
        isCrossCompany: true,
      }),
    ).toEqual(['&', START, END]);
  });

  test('the companies are added unless cross-company', () => {
    expect(
      buildKpiDomain({
        ...DATE_WINDOW,
        companyField: 'company_ids',
        companyIds: [1n, 2n],
        isCrossCompany: false,
      }),
    ).toEqual(['&', '&', START, END, ['company_ids', 'in', [1n, 2n]]]);
  });

  test('the additional domain is appended', () => {
    expect(
      buildKpiDomain({
        ...DATE_WINDOW,
        companyField: 'company_id',
        companyIds: [1n],
        additionalDomain: [
          ['subtype_id', '=', 4n],
          ['message_type', 'in', ['comment', 'email']],
        ],
        isCrossCompany: false,
      }),
    ).toEqual([
      '&',
      '&',
      '&',
      START,
      END,
      ['company_id', 'in', [1n]],
      ['subtype_id', '=', 4n],
      ['message_type', 'in', ['comment', 'email']],
    ]);
  });

  test('an empty additional domain changes nothing', () => {
    expect(
      buildKpiDomain({
        ...DATE_WINDOW,
        companyField: 'company_id',
        companyIds: [1n],
        additionalDomain: [],
        isCrossCompany: true,
      }),
    ).toEqual(['&', START, END]);
  });
});

describe('planKpiReadGroup (_calculate_kpi read_group, :449-490)', () => {
  test('counts per company by default', () => {
    expect(
      planKpiReadGroup({
        ...DATE_WINDOW,
        companyField: 'company_id',
        companyIds: [1n],
        isCrossCompany: false,
      }),
    ).toEqual({
      domain: ['&', '&', START, END, ['company_id', 'in', [1n]]],
      groupby: ['company_id'],
      aggregates: ['__count'],
    });
  });

  test('a cross-company KPI is not grouped and can sum a field', () => {
    const plan = planKpiReadGroup({
      ...DATE_WINDOW,
      companyField: 'company_id',
      companyIds: [],
      sumField: 'amount_total',
      isCrossCompany: true,
    });
    expect(plan.groupby).toEqual([]);
    expect(plan.aggregates).toEqual(['amount_total:sum']);
  });
});

describe('resolveKpiValue (_calculate_kpi values, :477-490)', () => {
  // Odoo test: test_digest_kpi_res_users_connected_value expects 2 for the
  // current company's digest, 0 when the KPI is in another company, and 2 for
  // a digest without company.
  test('a cross-company KPI takes the single aggregate', () => {
    expect(resolveKpiValue([{ companyId: 1n, value: 7 }], 2n, 1n, true)).toBe(7);
    expect(resolveKpiValue([], 2n, 1n, true)).toBe(0);
  });

  test('a per-company KPI reads its company row', () => {
    const rows = [
      { companyId: 1n, value: 3 },
      { companyId: 2n, value: 5 },
    ];
    expect(resolveKpiValue(rows, 2n, 1n, false)).toBe(5);
    expect(resolveKpiValue(rows, 3n, 1n, false)).toBe(0);
  });

  test('a digest without company uses the current company', () => {
    expect(resolveKpiValue([{ companyId: 1n, value: 3 }], null, 1n, false)).toBe(3);
  });

  test('a duplicated company row keeps the last value, as the dict does', () => {
    const rows = [
      { companyId: 1n, value: 3 },
      { companyId: 1n, value: 4 },
    ];
    expect(resolveKpiValue(rows, 1n, 1n, false)).toBe(4);
  });
});
