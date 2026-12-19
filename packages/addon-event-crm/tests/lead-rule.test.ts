import { describe, expect, test } from 'bun:test';

import {
  computeLeadRuleDefaults,
  filterRegistrations,
  onchangeLeadSalesTeamId,
  planRuleRegistrations,
} from '../index';

import { makeRegistration, makeRule, matchesDomain } from './fixtures';

// Odoo 20 source: odoo-old/addons/event_crm/models/event_lead_rule.py.

describe('computeLeadRuleDefaults (event_lead_rule.py:72, 77-89, 103-106)', () => {
  test('the crm use-lead group selects the lead type', () => {
    expect(computeLeadRuleDefaults({ useLeadGroup: true })).toEqual({
      active: true,
      leadCreationBasis: 'attendee',
      leadCreationTrigger: 'create',
      leadType: 'lead',
    });
    expect(computeLeadRuleDefaults({ useLeadGroup: false }).leadType).toBe('opportunity');
  });
});

describe('onchangeLeadSalesTeamId (event_lead_rule.py:113-116)', () => {
  test('a team with a salesperson replaces the salesperson', () => {
    expect(onchangeLeadSalesTeamId({ leadSalesTeamId: 3n, teamUserId: 7n, leadUserId: 5n })).toBe(
      7n,
    );
  });

  test('a team without a salesperson keeps the current value', () => {
    expect(onchangeLeadSalesTeamId({ leadSalesTeamId: 3n, teamUserId: null, leadUserId: 5n })).toBe(
      5n,
    );
  });

  test('no team keeps the current value', () => {
    expect(onchangeLeadSalesTeamId({ leadSalesTeamId: null, teamUserId: 7n, leadUserId: 5n })).toBe(
      5n,
    );
  });
});

describe('filterRegistrations (event_lead_rule.py:202-229)', () => {
  const registrations = [
    makeRegistration({ id: 1n, companyId: 10n, eventId: 1n, eventTypeId: 100n }),
    makeRegistration({ id: 2n, companyId: 10n, eventId: 2n, eventTypeId: 101n }),
    makeRegistration({ id: 3n, companyId: 11n, eventId: 1n, eventTypeId: 100n }),
  ];

  test('no filter, company, event or type keeps every registration', () => {
    const result = filterRegistrations({ registrations, rule: makeRule({ id: 1n }) });
    expect(result.registrations.map((registration) => registration.id)).toEqual([1n, 2n, 3n]);
    expect(result.pendingDomain).toBeNull();
  });

  test('the company restricts to the event company', () => {
    const result = filterRegistrations({
      registrations,
      rule: makeRule({ id: 1n, companyId: 10n }),
    });
    expect(result.registrations.map((registration) => registration.id)).toEqual([1n, 2n]);
  });

  test('an event restricts to it', () => {
    const result = filterRegistrations({
      registrations,
      rule: makeRule({ id: 1n, eventId: 2n }),
    });
    expect(result.registrations.map((registration) => registration.id)).toEqual([2n]);
  });

  test('event and event type combine with OR, not AND', () => {
    const result = filterRegistrations({
      registrations,
      rule: makeRule({ id: 1n, eventId: 2n, eventTypeIds: [100n] }),
    });
    expect(result.registrations.map((registration) => registration.id)).toEqual([1n, 2n, 3n]);
  });

  test('the registration domain applies first', () => {
    const result = filterRegistrations({
      registrations,
      rule: makeRule({
        id: 1n,
        eventRegistrationFilter: [['event_id', '=', 1n]],
      }),
      matchesDomain,
    });
    expect(result.registrations.map((registration) => registration.id)).toEqual([1n, 3n]);
  });

  test('an empty domain is skipped like the [] text', () => {
    const result = filterRegistrations({
      registrations,
      rule: makeRule({ id: 1n, eventRegistrationFilter: [] }),
    });
    expect(result.registrations).toHaveLength(3);
    expect(result.pendingDomain).toBeNull();
  });

  test('without a domain evaluator the filter is returned as pending', () => {
    const domain = [['event_id', '=', 1n]] as const;
    const result = filterRegistrations({
      registrations,
      rule: makeRule({ id: 1n, eventRegistrationFilter: domain }),
    });
    expect(result.registrations).toHaveLength(3);
    expect(result.pendingDomain).toEqual(domain);
  });
});

describe('planRuleRegistrations (event_lead_rule.py:150-170)', () => {
  test('registrations already linked to a lead of a rule are skipped for it', () => {
    const registrations = [
      makeRegistration({ id: 3n }),
      makeRegistration({ id: 1n }),
      makeRegistration({ id: 2n }),
    ];
    const result = planRuleRegistrations({
      registrations,
      rules: [makeRule({ id: 5n }), makeRule({ id: 6n })],
      existingLeads: [
        { eventLeadRuleId: 5n, registrationIds: [2n] },
        { eventLeadRuleId: 6n, registrationIds: [3n] },
      ],
    });
    expect(
      result.matches.map((match) => [match.ruleId, match.registrations.map((reg) => reg.id)]),
    ).toEqual([
      [5n, [1n, 3n]],
      [6n, [1n, 2n]],
    ]);
  });

  test('registrations are sorted by id and the union keeps first-seen order', () => {
    const registrations = [
      makeRegistration({ id: 3n }),
      makeRegistration({ id: 1n }),
      makeRegistration({ id: 2n }),
    ];
    const result = planRuleRegistrations({
      registrations,
      rules: [makeRule({ id: 5n }), makeRule({ id: 6n })],
      existingLeads: [],
    });
    expect(result.matches[0].registrations.map((reg) => reg.id)).toEqual([1n, 2n, 3n]);
    expect(result.newRegistrations.map((reg) => reg.id)).toEqual([1n, 2n, 3n]);
  });

  test('the rule domain narrows the matches', () => {
    const registrations = [
      makeRegistration({ id: 1n, email: 'a@test.example.com' }),
      makeRegistration({ id: 2n, email: 'b@other.example.com' }),
    ];
    const result = planRuleRegistrations({
      registrations,
      rules: [
        makeRule({ id: 5n, eventRegistrationFilter: [['email', 'ilike', '@test.example.com']] }),
      ],
      existingLeads: [],
      matchesDomain,
    });
    expect(result.matches[0].registrations.map((reg) => reg.id)).toEqual([1n]);
  });
});
