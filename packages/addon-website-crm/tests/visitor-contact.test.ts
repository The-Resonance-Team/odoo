// Ports website.visitor contact fallback and message composer decisions.
// The email/phone sequence follows test_website_visitor.py:
// test_compute_email_phone. The composer cases derive from
// website_visitor.py:33-43 and :58-69.
import { describe, expect, test } from 'bun:test';

import {
  computeEmailPhone,
  planMessageComposerCheck,
  prepareMessageComposerContext,
  type MessageComposerLead,
  type VisitorContactLead,
} from '../index';

const customer = {
  partnerEmailNormalized: 'test@test.example.com',
  partnerPhone: '+32456001122',
};

function lead(id: bigint, values: Partial<VisitorContactLead> = {}): VisitorContactLead {
  return {
    id,
    createDate: '2024-01-01 10:00:00',
    emailNormalized: false,
    phone: false,
    ...values,
  };
}

describe('website.visitor._compute_email_phone (website_visitor.py:18-31)', () => {
  test('the Odoo test_compute_email_phone sequence', () => {
    const lead1 = lead(1n, {
      createDate: '2024-01-01 10:00:00',
      emailNormalized: 'beaufort@test.example.com',
    });
    // The Odoo test's lead_2 email_from is 'Martino Brie <brie@test.example.com'
    // (no closing '>'), so email_normalize returns False: only the phone is used.
    const lead2 = lead(2n, {
      createDate: '2024-01-02 10:00:00',
      emailNormalized: false,
      phone: '+32456001122',
    });

    // no partner: nothing
    expect(
      computeEmailPhone({
        partnerId: false,
        partnerEmailNormalized: false,
        partnerPhone: false,
        leadIds: [],
        leads: [],
      }),
    ).toEqual({ email: false, mobile: false });

    // partner information copied on visitor
    expect(computeEmailPhone({ partnerId: 5n, ...customer, leadIds: [], leads: [] })).toEqual({
      email: 'test@test.example.com',
      mobile: '+32456001122',
    });

    // partner reset: nothing
    expect(
      computeEmailPhone({
        partnerId: false,
        partnerEmailNormalized: false,
        partnerPhone: false,
        leadIds: [],
        leads: [],
      }),
    ).toEqual({ email: false, mobile: false });

    // first lead updates the email only
    expect(
      computeEmailPhone({
        partnerId: false,
        partnerEmailNormalized: false,
        partnerPhone: false,
        leadIds: [1n],
        leads: [lead1],
      }),
    ).toEqual({ email: 'beaufort@test.example.com', mobile: false });

    // second lead keeps the first email but provides the phone
    expect(
      computeEmailPhone({
        partnerId: false,
        partnerEmailNormalized: false,
        partnerPhone: false,
        leadIds: [1n, 2n],
        leads: [lead1, lead2],
      }),
    ).toEqual({ email: 'beaufort@test.example.com', mobile: '+32456001122' });

    // partner wins over the leads
    expect(
      computeEmailPhone({ partnerId: 5n, ...customer, leadIds: [1n, 2n], leads: [lead1, lead2] }),
    ).toEqual({ email: 'test@test.example.com', mobile: '+32456001122' });

    // partner phone cleared: the mobile falls back to the newest lead
    expect(
      computeEmailPhone({
        partnerId: 5n,
        partnerEmailNormalized: 'test@test.example.com',
        partnerPhone: false,
        leadIds: [1n, 2n],
        leads: [lead1, lead2],
      }),
    ).toEqual({ email: 'test@test.example.com', mobile: '+32456001122' });
  });

  test('the newest lead with an email wins when the email is empty', () => {
    const older = lead(1n, { emailNormalized: 'old@test.example.com' });
    const newer = lead(2n, {
      createDate: '2024-02-01 00:00:00',
      emailNormalized: 'new@test.example.com',
    });
    expect(
      computeEmailPhone({
        partnerId: false,
        partnerEmailNormalized: false,
        partnerPhone: false,
        leadIds: [1n, 2n],
        leads: [older, newer],
      }).email,
    ).toBe('new@test.example.com');
  });

  test('an existing partner email is not replaced by a lead', () => {
    expect(
      computeEmailPhone({
        partnerId: 5n,
        partnerEmailNormalized: 'test@test.example.com',
        partnerPhone: false,
        leadIds: [1n],
        leads: [lead(1n, { emailNormalized: 'lead@test.example.com', phone: '+32456001122' })],
      }),
    ).toEqual({ email: 'test@test.example.com', mobile: '+32456001122' });
  });

  test('leads outside lead_ids are ignored', () => {
    expect(
      computeEmailPhone({
        partnerId: false,
        partnerEmailNormalized: false,
        partnerPhone: false,
        leadIds: [],
        leads: [lead(1n, { emailNormalized: 'x@test.example.com' })],
      }).email,
    ).toBe(false);
  });

  test('equal create_date keeps the input (recordset) order', () => {
    const first = lead(1n, { emailNormalized: 'first@test.example.com' });
    const second = lead(2n, { emailNormalized: 'second@test.example.com' });
    expect(
      computeEmailPhone({
        partnerId: false,
        partnerEmailNormalized: false,
        partnerPhone: false,
        leadIds: [1n, 2n],
        leads: [first, second],
      }).email,
    ).toBe('first@test.example.com');
  });
});

function composerLead(id: bigint, values: Partial<MessageComposerLead> = {}): MessageComposerLead {
  return {
    id,
    type: 'lead',
    active: true,
    stageSequence: 1,
    probability: 0,
    partnerId: false,
    ...values,
  };
}

describe('website.visitor._check_for_message_composer (website_visitor.py:33-43)', () => {
  test('the super check wins', () => {
    expect(planMessageComposerCheck({ superCheck: true, leads: [] })).toEqual({
      needsComposer: true,
      partnerPlan: null,
    });
  });

  test('without a contact and without leads there is nothing to compose', () => {
    expect(planMessageComposerCheck({ superCheck: false, leads: [] })).toEqual({
      needsComposer: false,
    });
  });

  test('without any lead partner the first recordset lead gets a partner', () => {
    const leads = [composerLead(7n), composerLead(3n, { stageSequence: 9 })];
    expect(planMessageComposerCheck({ superCheck: false, leads })).toEqual({
      needsComposer: true,
      partnerPlan: { mainLeadId: 7n, createMissing: true, assignVisitorPartner: true },
    });
  });

  test('an existing lead partner needs no assignment', () => {
    const leads = [composerLead(7n), composerLead(3n, { stageSequence: 9, partnerId: 42n })];
    expect(planMessageComposerCheck({ superCheck: false, leads })).toEqual({
      needsComposer: true,
      partnerPlan: null,
    });
  });
});

describe('website.visitor._prepare_message_composer_context (website_visitor.py:58-69)', () => {
  test('a visitor partner defers to the base context', () => {
    expect(
      prepareMessageComposerContext({
        partnerId: 5n,
        leads: [composerLead(1n, { partnerId: 9n })],
      }),
    ).toBeNull();
  });

  test('no leads defers to the base context', () => {
    expect(prepareMessageComposerContext({ partnerId: false, leads: [] })).toBeNull();
  });

  test('no lead partner defers to the base context', () => {
    expect(
      prepareMessageComposerContext({ partnerId: false, leads: [composerLead(1n)] }),
    ).toBeNull();
  });

  test('targets the best lead but the first partner in confidence order', () => {
    // The res_id is sorted_leads[0], even when that lead has no partner.
    const leads = [composerLead(1n, { partnerId: 100n }), composerLead(2n, { stageSequence: 5 })];
    expect(prepareMessageComposerContext({ partnerId: false, leads })).toEqual({
      default_model: 'crm.lead',
      default_res_id: 2n,
      default_partner_ids: [100n],
    });
  });

  test('the first partner in confidence order wins', () => {
    const leads = [
      composerLead(1n, { stageSequence: 2, partnerId: 100n }),
      composerLead(2n, { stageSequence: 3, partnerId: 200n }),
    ];
    expect(prepareMessageComposerContext({ partnerId: false, leads })?.default_partner_ids).toEqual(
      [200n],
    );
  });
});
