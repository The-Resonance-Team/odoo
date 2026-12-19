import { describe, expect, test } from 'bun:test';

import { planLeadGeneration, planRuleLeadValues, type LeadContactOptions } from '../index';

import { makeRegistration, makeRule, matchesDomain, PUBLIC_PARTNER_ID } from './fixtures';

// Odoo 20 source: odoo-old/addons/event_crm/models/event_registration.py
// (_apply_lead_generation_rules, :96-117; _run_on_registrations composition,
// event_lead_rule.py:150-196).

const contactOptions: LeadContactOptions = { publicPartnerId: PUBLIC_PARTNER_ID };

describe('planLeadGeneration (event_registration.py:96-117)', () => {
  const rules = [
    { id: 1n, leadCreationTrigger: 'create' as const },
    { id: 2n, leadCreationTrigger: 'confirm' as const },
    { id: 3n, leadCreationTrigger: 'done' as const },
  ];

  test('open and done registrations add the confirm and done triggers', () => {
    const plan = planLeadGeneration({
      registrations: [
        { id: 1n, state: 'open' },
        { id: 2n, state: 'done' },
      ],
      rules,
    });
    expect(plan.searchTriggers).toEqual(['create', 'confirm', 'done']);
    expect(plan.passes.map((pass) => [pass.trigger, pass.rules.map((rule) => rule.id)])).toEqual([
      ['create', [1n]],
      ['confirm', [2n]],
      ['done', [3n]],
    ]);
  });

  test('draft registrations only search the create trigger', () => {
    const plan = planLeadGeneration({
      registrations: [{ id: 1n, state: 'draft' }],
      rules,
    });
    expect(plan.searchTriggers).toEqual(['create']);
    expect(plan.passes.map((pass) => pass.trigger)).toEqual(['create']);
  });

  test('explicit rules skip the trigger search but keep the state gates', () => {
    const plan = planLeadGeneration({
      registrations: [{ id: 1n, state: 'open' }],
      rules,
      explicitRules: true,
    });
    expect(plan.searchTriggers).toBeNull();
    expect(plan.passes.map((pass) => pass.trigger)).toEqual(['create', 'confirm']);
  });

  test('no rule of a trigger means no pass', () => {
    const plan = planLeadGeneration({
      registrations: [{ id: 1n, state: 'open' }],
      rules: [{ id: 1n, leadCreationTrigger: 'done' }],
    });
    expect(plan.passes).toEqual([]);
  });
});

describe('planRuleLeadValues (event_lead_rule.py:150-196)', () => {
  // Odoo case: test_event_crm_flow_batch_create (5 registrations, one with an
  // invalid email filtered out by the rule domain).
  const registrations = [
    makeRegistration({ id: 1n, email: 'email.1@test.example.com' }),
    makeRegistration({ id: 2n, email: 'email.2@test.example.com' }),
    makeRegistration({ id: 3n, email: 'email.3@test.example.com' }),
    makeRegistration({ id: 4n, email: 'email.4@test.example.com' }),
    makeRegistration({ id: 5n, email: '"John Doe" <invalid@not.example.com>' }),
  ];
  const filter = [['email', 'ilike', '@test.example.com']] as const;
  const attendeeRule = makeRule({
    id: 1n,
    leadCreationBasis: 'attendee',
    eventRegistrationFilter: filter,
    leadType: 'lead',
  });
  const orderRule = makeRule({
    id: 2n,
    leadCreationBasis: 'order',
    eventRegistrationFilter: filter,
    leadType: 'opportunity',
  });

  test('attendee rules create one lead value per registration, order rules one per batch', () => {
    const plan = planRuleLeadValues({
      registrations,
      rules: [attendeeRule, orderRule],
      existingLeads: [],
      matchesDomain,
      contactOptions,
    });
    expect(plan.leadValues).toHaveLength(5);
    expect(plan.leadValues.slice(0, 4).map((values) => values.registrationIds)).toEqual([
      [1n],
      [2n],
      [3n],
      [4n],
    ]);
    expect(plan.leadValues[4].registrationIds).toEqual([1n, 2n, 3n, 4n]);
    expect(plan.leadValues[4].type).toBe('opportunity');
    expect(plan.pendingDomains).toEqual([]);
  });

  test('order rules group by create date and event', () => {
    const plan = planRuleLeadValues({
      registrations: [
        makeRegistration({ id: 1n, createDate: 'd1' }),
        makeRegistration({ id: 2n, createDate: 'd1' }),
        makeRegistration({ id: 3n, createDate: 'd2' }),
      ],
      rules: [orderRule],
      existingLeads: [],
      contactOptions,
    });
    expect(plan.leadValues.map((values) => values.registrationIds)).toEqual([[1n, 2n], [3n]]);
  });

  test('registrations already on a lead of the rule are skipped', () => {
    const plan = planRuleLeadValues({
      registrations: [makeRegistration({ id: 1n }), makeRegistration({ id: 2n })],
      rules: [attendeeRule],
      existingLeads: [{ eventLeadRuleId: 1n, registrationIds: [2n] }],
      contactOptions,
    });
    expect(plan.leadValues.map((values) => values.registrationIds)).toEqual([[1n]]);
  });

  test('a rule domain without evaluator is reported as pending', () => {
    const plan = planRuleLeadValues({
      registrations: [makeRegistration({ id: 1n })],
      rules: [attendeeRule],
      existingLeads: [],
      contactOptions,
    });
    expect(plan.pendingDomains).toEqual([{ ruleId: 1n, domain: filter }]);
  });
});
