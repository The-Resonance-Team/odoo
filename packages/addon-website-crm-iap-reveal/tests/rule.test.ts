import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_ENDPOINT,
  DEFAULT_REVEAL_BATCH_LIMIT,
  DEFAULT_REVEAL_MONTH_VALID,
  REVEAL_ENDPOINT_PATH,
  buildActiveRevealRules,
  buildRevealLeadVals,
  buildRevealRulePayload,
  classifyRevealServiceResult,
  computeRevealLeadMonthCutoff,
  decideRevealLeadCreate,
  isRevealRegexValid,
  matchRevealRules,
  normalizeRevealRegex,
  prepareIapPayload,
} from '../index';

describe('constants / regex (crm_reveal_rule.py)', () => {
  test('defaults match Odoo source', () => {
    expect(DEFAULT_REVEAL_BATCH_LIMIT).toBe(25);
    expect(DEFAULT_REVEAL_MONTH_VALID).toBe(6);
    expect(DEFAULT_ENDPOINT).toBe('https://iap-services.odoo.com');
    expect(REVEAL_ENDPOINT_PATH).toBe('/iap/clearbit/1/reveal');
  });

  test('normalizeRevealRegex: empty -> .*, / -> .*/$, else unchanged (L147-153)', () => {
    expect(normalizeRevealRegex('')).toBe('.*');
    expect(normalizeRevealRegex(null)).toBe('.*');
    expect(normalizeRevealRegex(undefined)).toBe('.*');
    expect(normalizeRevealRegex('/')).toBe('.*/$');
    expect(normalizeRevealRegex('/page*')).toBe('/page*');
  });

  test('isRevealRegexValid accepts empty and valid regex, rejects invalid (L83-90)', () => {
    expect(isRevealRegexValid('')).toBe(true);
    expect(isRevealRegexValid(null)).toBe(true);
    expect(isRevealRegexValid('/page.*')).toBe(true);
    expect(isRevealRegexValid('[')).toBe(false);
  });
});

describe('buildActiveRevealRules (L104-170)', () => {
  test('builds country index and normalizes regex/website/state codes', () => {
    const active = buildActiveRevealRules([
      {
        id: 1n,
        regexUrl: '',
        websiteId: 10n,
        countries: [{ code: 'BE' }, { code: 'US' }],
        states: [],
      },
      {
        id: 2n,
        regexUrl: '/',
        websiteId: null,
        countries: [{ code: 'BE' }],
        states: [],
      },
    ]);

    expect(active.rules).toEqual([
      {
        id: 1n,
        regex: '.*',
        websiteId: 10n,
        countryCodes: ['BE', 'US'],
        stateCodes: [
          ['BE', null],
          ['US', null],
        ],
      },
      {
        id: 2n,
        regex: '.*/$',
        websiteId: false,
        countryCodes: ['BE'],
        stateCodes: [['BE', null]],
      },
    ]);
    expect(active.countryRules).toEqual({ BE: [0, 1], US: [0] });
  });

  test('state-specific rule removes country wildcard for that country only (L155-164)', () => {
    const active = buildActiveRevealRules([
      {
        id: 1n,
        regexUrl: '.*',
        websiteId: null,
        countries: [{ code: 'US' }, { code: 'BE' }],
        states: [{ countryCode: 'US', code: 'NY' }],
      },
    ]);
    expect(active.rules[0].stateCodes).toEqual([
      ['BE', null],
      ['US', 'NY'],
    ]);
  });
});

describe('matchRevealRules (L180-196)', () => {
  const active = buildActiveRevealRules([
    {
      id: 1n,
      regexUrl: '/pricing',
      websiteId: 2n,
      countries: [{ code: 'US' }],
      states: [{ countryCode: 'US', code: 'NY' }],
    },
    {
      id: 2n,
      regexUrl: '.*',
      websiteId: null,
      countries: [{ code: 'US' }],
      states: [],
    },
  ]);

  test('matches by country/state, website, exclusion and regex', () => {
    const matches = matchRevealRules({
      activeRules: active,
      websiteId: 2n,
      url: 'https://example.com/pricing',
      countryCode: 'US',
      stateCode: 'NY',
      rulesExcluded: [],
    });
    expect(matches.map((r) => r.id)).toEqual([1n, 2n]);
  });

  test('excludes rule ids present as strings (cookie format)', () => {
    const matches = matchRevealRules({
      activeRules: active,
      websiteId: 2n,
      url: 'https://example.com/pricing',
      countryCode: 'US',
      stateCode: 'NY',
      rulesExcluded: ['1'],
    });
    expect(matches.map((r) => r.id)).toEqual([2n]);
  });

  test('rejects wrong website, wrong state, or non-matching url', () => {
    expect(
      matchRevealRules({
        activeRules: active,
        websiteId: 9n,
        url: 'https://example.com/pricing',
        countryCode: 'US',
        stateCode: 'NY',
        rulesExcluded: [],
      }).map((r) => r.id),
    ).toEqual([2n]);

    expect(
      matchRevealRules({
        activeRules: active,
        websiteId: 2n,
        url: 'https://example.com/pricing',
        countryCode: 'US',
        stateCode: 'CA',
        rulesExcluded: [],
      }).map((r) => r.id),
    ).toEqual([2n]);

    expect(
      matchRevealRules({
        activeRules: active,
        websiteId: 2n,
        url: 'https://example.com/about',
        countryCode: 'US',
        stateCode: 'NY',
        rulesExcluded: [],
      }).map((r) => r.id),
    ).toEqual([2n]);
  });
});

describe('payload building (L255-307)', () => {
  test('buildRevealRulePayload maps company fields and people fields', () => {
    expect(
      buildRevealRulePayload(
        {
          id: 7n,
          leadFor: 'people',
          countryCodes: ['US'],
          filterOnSize: true,
          companySizeMin: 0,
          companySizeMax: 1000,
          industrySicGroups: ['42', '54'],
          contactFilterType: 'role',
          preferredRoleRevealId: 'ceo',
          otherRoleRevealIds: ['cto', 'cfo'],
          seniorityRevealId: 'director',
          extraContacts: 3,
        },
        'BE',
      ),
    ).toEqual({
      rule_id: 7n,
      lead_for: 'people',
      countries: ['US'],
      filter_on_size: true,
      company_size_min: 0,
      company_size_max: 1000,
      industry_tags: ['42', '54'],
      user_country: 'BE',
      contact_filter_type: 'role',
      preferred_role: 'ceo',
      other_roles: ['cto', 'cfo'],
      seniority: 'director',
      extra_contacts: 2,
    });
  });

  test('prepareIapPayload dedupes rule ids and keeps payload shape', () => {
    const payload = prepareIapPayload({
      ipToRuleIds: { '1.1.1.1': [1n, 2n], '2.2.2.2': [2n] },
      rules: [
        {
          id: 1n,
          leadFor: 'companies',
          countryCodes: ['BE'],
          filterOnSize: false,
          companySizeMin: 0,
          companySizeMax: 1000,
          industrySicGroups: [],
        },
        {
          id: 2n,
          leadFor: 'companies',
          countryCodes: ['US'],
          filterOnSize: true,
          companySizeMin: 10,
          companySizeMax: 50,
          industrySicGroups: ['99'],
        },
      ],
      companyCountryCode: false,
    });
    expect(Object.keys(payload.rules)).toEqual(['1', '2']);
    expect(payload.ips).toEqual({ '1.1.1.1': [1n, 2n], '2.2.2.2': [2n] });
    expect(payload.rules['1'].user_country).toBe(false);
  });
});

describe('lead creation decisions (L352-420)', () => {
  test('decideRevealLeadCreate guards rule/clearbit/existing', () => {
    expect(
      decideRevealLeadCreate({ result: { ip: '1.1.1.1' }, existingLeadForClearbitId: false }),
    ).toEqual({
      action: 'skip_no_rule',
    });
    expect(
      decideRevealLeadCreate({
        result: { ip: '1.1.1.1', rule_id: 1n, clearbit_id: false },
        existingLeadForClearbitId: false,
      }),
    ).toEqual({ action: 'skip_no_clearbit' });
    expect(
      decideRevealLeadCreate({
        result: { ip: '1.1.1.1', rule_id: 1n, clearbit_id: 'abc' },
        existingLeadForClearbitId: true,
      }),
    ).toEqual({ action: 'skip_existing', clearbitId: 'abc' });
    expect(
      decideRevealLeadCreate({
        result: { ip: '1.1.1.1', rule_id: 1n, clearbit_id: 'abc' },
        existingLeadForClearbitId: false,
      }),
    ).toEqual({ action: 'create' });
  });

  test('buildRevealLeadVals merges base vals, first person, reveal fields and suffix (L388-420)', () => {
    const vals = buildRevealLeadVals({
      baseLeadVals: { name: "Acme's opportunity", email_from: 'info@acme.test' },
      result: {
        ip: '9.9.9.9',
        rule_id: 3n,
        credit: 2,
        people_data: [{ full_name: 'Jane Doe', email: 'jane@acme.test', title: 'CEO' }],
      },
      rule: { id: 3n, priority: '2', suffix: 'ts1' },
    });

    expect(vals).toMatchObject({
      name: "Acme's opportunity - ts1",
      contact_name: 'Jane Doe',
      email_from: 'jane@acme.test',
      function: 'CEO',
      priority: '2',
      reveal_ip: '9.9.9.9',
      reveal_rule_id: 3n,
      referred: 'Website Visitor',
      reveal_iap_credits: 2,
    });
  });

  test('buildRevealLeadVals keeps base contact when no people_data and no suffix', () => {
    const vals = buildRevealLeadVals({
      baseLeadVals: { name: "Acme's opportunity", email_from: 'info@acme.test' },
      result: { ip: '1.2.3.4', rule_id: 5n, credit: 1 },
      rule: { id: 5n, priority: null, suffix: null },
    });
    expect(vals.name).toBe("Acme's opportunity");
    expect(vals.email_from).toBe('info@acme.test');
    expect(vals.priority).toBe(false);
    expect(vals.reveal_iap_credits).toBe(1);
  });
});

describe('service/cutoff decisions (L225-350)', () => {
  test('computeRevealLeadMonthCutoff defaults to 6 months (L225-238)', () => {
    expect(computeRevealLeadMonthCutoff('2026-06-15')).toBe('2025-12-15');
    expect(computeRevealLeadMonthCutoff('2026-06-15', DEFAULT_REVEAL_MONTH_VALID)).toBe(
      '2025-12-15',
    );
  });

  test('classifyRevealServiceResult marks done/not_found and fills missing ips (L309-350)', () => {
    const out = classifyRevealServiceResult({
      requestedIps: ['1.1.1.1', '2.2.2.2', '3.3.3.3'],
      revealData: [
        { ip: '1.1.1.1', rule_id: 1n, clearbit_id: 'x', credit: 1 },
        { ip: '2.2.2.2', not_found: true },
      ],
      creditError: false,
    });
    expect(out.doneIps).toEqual(['1.1.1.1', '2.2.2.2']);
    expect(out.notFoundIps).toEqual(['2.2.2.2', '3.3.3.3']);
    expect(out.creditError).toBe(false);
  });
});
