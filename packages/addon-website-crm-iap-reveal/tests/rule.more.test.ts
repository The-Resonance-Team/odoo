import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_REVEAL_MONTH_VALID,
  buildRevealLeadVals,
  buildRevealRulePayload,
  classifyRevealServiceResult,
  computeRevealLeadMonthCutoff,
  decideRevealLeadCreate,
  prepareIapPayload,
} from '../index';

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
