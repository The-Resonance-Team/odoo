import { describe, expect, test } from 'bun:test';

import {
  computeEventTypeSeatsMax,
  defaultEventMailTypeIds,
  defaultTagCategorySequence,
  defaultTagColor,
  EVENT_STAGE_DEFAULTS,
} from '../index';

// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event/models/event_type.py:10-28 (_default_event_mail_type_ids)
//   odoo-old/addons/event/models/event_type.py:58-62 (_compute_seats_max)
//   odoo-old/addons/event/models/event_stage.py:14-18 (field defaults)
//   odoo-old/addons/event/models/event_tag.py:14-21 (_default_sequence)
//   odoo-old/addons/event/models/event_tag.py:32-33 (_default_color)
// Odoo tests: test_event_internals.py

describe('defaultEventMailTypeIds (event_type.py:10-28)', () => {
  test('three default communications', () => {
    // test_event_internals.py:471-498 (test_event_mail_default_config)
    // expects subscription now/after_sub, reminder 1 hour and 3 days before.
    expect(
      defaultEventMailTypeIds({ subscriptionTemplateId: 10n, reminderTemplateId: 20n }),
    ).toEqual([
      {
        intervalNbr: 0,
        intervalUnit: 'now',
        intervalType: 'after_sub',
        templateRef: 'mail.template, 10',
      },
      {
        intervalNbr: 1,
        intervalUnit: 'hours',
        intervalType: 'before_event',
        templateRef: 'mail.template, 20',
      },
      {
        intervalNbr: 3,
        intervalUnit: 'days',
        intervalType: 'before_event',
        templateRef: 'mail.template, 20',
      },
    ]);
  });
});

describe('computeEventTypeSeatsMax (event_type.py:58-62)', () => {
  test('reset to zero without the seats limitation', () => {
    // test_event_internals.py:1236-1254 (test_event_type_fields): 30 seats
    // then 0 after has_seats_limitation is cleared.
    expect(computeEventTypeSeatsMax({ hasSeatsLimitation: true, seatsMax: 30 })).toBe(30);
    expect(computeEventTypeSeatsMax({ hasSeatsLimitation: false, seatsMax: 30 })).toBe(0);
  });
});

describe('event.stage defaults (event_stage.py:14-18)', () => {
  test('sequence 1, not folded, not an end stage', () => {
    expect(EVENT_STAGE_DEFAULTS).toEqual({ sequence: 1, fold: false, pipeEnd: false });
  });
});

describe('event.tag defaults (event_tag.py:14-33)', () => {
  test('category sequence is one after the highest', () => {
    expect(defaultTagCategorySequence(null)).toBe(1);
    expect(defaultTagCategorySequence(4)).toBe(5);
  });

  test('color is randint(1, 11)', () => {
    expect(defaultTagColor(() => 0)).toBe(1);
    expect(defaultTagColor(() => 0.5)).toBe(6);
    expect(defaultTagColor(() => 0.999_999)).toBe(11);
  });
});
