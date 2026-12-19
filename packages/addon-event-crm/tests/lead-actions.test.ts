import { describe, expect, test } from 'bun:test';

import {
  computeEventLeadCount,
  computeLeadGenerationNotification,
  computeRegistrationLeadCount,
  EVENT_MANAGER_ERROR,
  eventLeadActionDomain,
  planEventLeadGeneration,
  prepareLeadAction,
  prepareQuestionAnswerRuleAction,
  registrationLeadActionDomain,
  type LeadWindowAction,
} from '../index';

// Odoo 20 source: odoo-old/addons/event_crm/models/event_event.py
// (action_view_leads :27-41, action_generate_leads :43-82),
// event_registration.py (action_view_leads :36-50),
// event_question_answer.py (action_add_rule_button :7-20).

const action: LeadWindowAction = {
  res_model: 'crm.lead',
  views: [
    [false, 'list'],
    [false, 'form'],
    [false, 'kanban'],
  ],
  context: { default_type: 'opportunity' },
};

describe('lead action domains (event_event.py:29, event_registration.py:38)', () => {
  test('the event domain targets the source event', () => {
    expect(eventLeadActionDomain(3n)).toEqual([['event_id', '=', 3n]]);
  });

  test('the registration domain targets the source registrations', () => {
    expect(registrationLeadActionDomain(4n)).toEqual([['registration_ids', 'in', 4n]]);
  });
});

describe('prepareLeadAction (event_event.py:27-41)', () => {
  test('a single lead opens its form directly', () => {
    expect(
      prepareLeadAction({
        action,
        domain: eventLeadActionDomain(3n),
        leadCount: 1,
        leadId: 5n,
      }),
    ).toEqual({
      res_model: 'crm.lead',
      views: [[false, 'form']],
      context: { default_type: 'opportunity', active_test: false },
      domain: [['event_id', '=', 3n]],
      res_id: 5n,
    });
  });

  test('several leads sort the list view first, keeping the other order', () => {
    const prepared = prepareLeadAction({
      action,
      domain: eventLeadActionDomain(3n),
      leadCount: 2,
      leadId: null,
    });
    expect(prepared.views).toEqual([
      [false, 'list'],
      [false, 'form'],
      [false, 'kanban'],
    ]);
    expect('res_id' in prepared).toBe(false);
  });

  test('active_test is forced over the action context', () => {
    const prepared = prepareLeadAction({
      action: { ...action, context: { active_test: true, other: 1 } },
      domain: registrationLeadActionDomain(4n),
      leadCount: 0,
      leadId: null,
    });
    expect(prepared.context).toEqual({ active_test: false, other: 1 });
  });
});

describe('lead counts (event_event.py:17-25, event_registration.py:18-21)', () => {
  test('events without leads count zero', () => {
    expect(
      computeEventLeadCount(
        [1n, 2n, 3n],
        [
          { eventId: 1n, count: 2 },
          { eventId: 3n, count: 1 },
        ],
      ),
    ).toEqual(
      new Map([
        [1n, 2],
        [2n, 0],
        [3n, 1],
      ]),
    );
  });

  test('the registration lead count is the length of its lead recordset', () => {
    expect(computeRegistrationLeadCount([1n, 2n])).toBe(2);
    expect(computeRegistrationLeadCount([])).toBe(0);
  });
});

describe('planEventLeadGeneration (event_event.py:43-71)', () => {
  test('only event managers may re-generate leads', () => {
    expect(() => planEventLeadGeneration({ hasManagerGroup: false, registrationCount: 0 })).toThrow(
      EVENT_MANAGER_ERROR,
    );
  });

  test('the default batch size is 200, included', () => {
    expect(planEventLeadGeneration({ hasManagerGroup: true, registrationCount: 200 })).toEqual({
      mode: 'sync',
    });
    expect(planEventLeadGeneration({ hasManagerGroup: true, registrationCount: 201 })).toEqual({
      mode: 'request',
    });
  });

  test('a custom batch size moves the threshold', () => {
    expect(
      planEventLeadGeneration({ hasManagerGroup: true, registrationCount: 5, batchSize: 4 }),
    ).toEqual({ mode: 'request' });
    expect(
      planEventLeadGeneration({ hasManagerGroup: true, registrationCount: 4, batchSize: 4 }),
    ).toEqual({ mode: 'sync' });
  });
});

describe('computeLeadGenerationNotification (event_event.py:61-81)', () => {
  test('the synchronous run reports the created leads', () => {
    expect(computeLeadGenerationNotification({ mode: 'sync', leadsCount: 3 }).params.message).toBe(
      'Yee-ha, 3 Leads have been created!',
    );
  });

  test('a synchronous run without leads reports the failure', () => {
    expect(computeLeadGenerationNotification({ mode: 'sync', leadsCount: 0 }).params.message).toBe(
      'Aww! No Leads created, check your Lead Generation Rules and try again.',
    );
  });

  test('the asynchronous run only acknowledges the request', () => {
    expect(computeLeadGenerationNotification({ mode: 'request' })).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'info',
        sticky: false,
        message: "Got it! We've noted your request. Your leads will be created soon!",
        next: { type: 'ir.actions.act_window_close' },
      },
    });
  });
});

describe('prepareQuestionAnswerRuleAction (event_question_answer.py:7-20)', () => {
  test('the new rule is filtered on the answer of the question', () => {
    expect(
      prepareQuestionAnswerRuleAction({
        name: 'Answer test',
        userId: 7n,
        questionIds: [10n],
        answerIds: [11n],
      }),
    ).toEqual({
      context: {
        default_name: 'Answer test',
        default_lead_user_id: 7n,
        default_event_registration_filter: [
          '&',
          ['registration_answer_ids.question_id', 'in', [10n]],
          ['registration_answer_choice_ids.value_answer_id', 'in', [11n]],
        ],
      },
      target: 'new',
    });
  });
});
