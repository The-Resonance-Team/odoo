import { describe, expect, test } from 'bun:test';

import { classifyLeadEnrichment, planLeadEnrichment, type LeadEnrichRecord } from '../index';

// Odoo 20 source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py:51-81.
// Expected values follow tests/test_lead_enrich.py and the source templates.

const lead = (overrides: Partial<LeadEnrichRecord> = {}): LeadEnrichRecord => ({
  id: 1n,
  probability: 10,
  iapEnrichDone: false,
  emailFrom: 'test_mail_0@megaexample.com',
  emailFromNormalized: 'test_mail_0@megaexample.com',
  ...overrides,
});

describe('classifyLeadEnrichment', () => {
  test('a company email is enriched with its domain', () => {
    expect(classifyLeadEnrichment(lead())).toEqual({
      action: 'enrich',
      domain: 'megaexample.com',
    });
  });

  test('the domain comes from the normalized email', () => {
    expect(
      classifyLeadEnrichment(
        lead({
          emailFrom: 'Test Lead <Lead@MegaExample.COM>',
          emailFromNormalized: 'lead@megaexample.com',
        }),
      ),
    ).toEqual({ action: 'enrich', domain: 'megaexample.com' });
  });

  test('without a normalized value the raw email is used (documented gap)', () => {
    expect(
      classifyLeadEnrichment(
        lead({ emailFrom: 'x@megaexample.com', emailFromNormalized: undefined }),
      ),
    ).toEqual({
      action: 'enrich',
      domain: 'megaexample.com',
    });
  });

  test('a won lead is skipped', () => {
    expect(classifyLeadEnrichment(lead({ probability: 100 }))).toEqual({
      action: 'skip',
      reason: 'won-or-done',
    });
  });

  test('an already enriched lead is skipped', () => {
    expect(classifyLeadEnrichment(lead({ iapEnrichDone: true }))).toEqual({
      action: 'skip',
      reason: 'won-or-done',
    });
  });

  test('a lead without email is skipped', () => {
    expect(classifyLeadEnrichment(lead({ emailFrom: null }))).toEqual({
      action: 'skip',
      reason: 'no-email',
    });
  });

  test('an email that does not normalize is marked done with the no-email template', () => {
    expect(classifyLeadEnrichment(lead({ emailFromNormalized: null }))).toEqual({
      action: 'mark-done',
      template: 'no-email',
    });
  });

  test('a generic provider is marked done with the notfound template', () => {
    expect(
      classifyLeadEnrichment(
        lead({ emailFrom: 'someone@gmail.com', emailFromNormalized: 'someone@gmail.com' }),
      ),
    ).toEqual({ action: 'mark-done', template: 'notfound' });
  });

  test('a short domain is still enriched', () => {
    // test_enrich_internals writes leads[0].email_from = 'test@test1'.
    expect(
      classifyLeadEnrichment(lead({ emailFrom: 'test@test1', emailFromNormalized: 'test@test1' })),
    ).toEqual({ action: 'enrich', domain: 'test1' });
  });

  test('an invalid normalized email is an error, like the source split', () => {
    expect(() => classifyLeadEnrichment(lead({ emailFromNormalized: 'no-at-sign' }))).toThrow(
      'normalized email has no domain: no-at-sign',
    );
  });
});

describe('planLeadEnrichment', () => {
  test('collects the request domains and the pre-request mark-done writes', () => {
    const plan = planLeadEnrichment([
      lead({ id: 1n }),
      lead({ id: 2n, emailFromNormalized: null }),
      lead({ id: 3n, emailFrom: 'a@gmail.com', emailFromNormalized: 'a@gmail.com' }),
      lead({ id: 4n, emailFrom: 'b@other.com', emailFromNormalized: 'b@other.com' }),
      lead({ id: 5n, probability: 100 }),
      lead({ id: 6n, emailFrom: null }),
    ]);
    expect(plan).toEqual({
      enrich: [
        { leadId: 1n, domain: 'megaexample.com' },
        { leadId: 4n, domain: 'other.com' },
      ],
      markDone: [
        { leadId: 2n, template: 'no-email' },
        { leadId: 3n, template: 'notfound' },
      ],
    });
  });

  test('keeps the dict semantics for a duplicated lead id', () => {
    const plan = planLeadEnrichment([
      lead({ id: 1n, emailFromNormalized: 'a@first.com' }),
      lead({ id: 1n, emailFromNormalized: 'a@second.com' }),
    ]);
    expect(plan.enrich).toEqual([{ leadId: 1n, domain: 'second.com' }]);
  });

  test('an empty enrich list means no request is made', () => {
    const plan = planLeadEnrichment([lead({ id: 1n, emailFromNormalized: null })]);
    expect(plan.enrich).toEqual([]);
    expect(plan.markDone).toEqual([{ leadId: 1n, template: 'no-email' }]);
  });
});
