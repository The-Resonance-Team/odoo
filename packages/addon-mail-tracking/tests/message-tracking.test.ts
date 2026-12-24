import { describe, expect, test } from 'bun:test';

import type { EmptyTrackingMessage } from '../index';
import {
  filterEmptyMessagesWithoutTracking,
  MESSAGE_COPY_TRACKING_ERROR,
  planMessageCopyTracking,
  planMessageCreate,
  planTrackingData,
} from '../index';

// Odoo 20 source: odoo-old/addons/mail_tracking/models/mail_message.py:
// copy_data:33-43, create:45-52, _create_tracking_data:54-70, _filter_empty:72-78.

describe('planMessageCreate', () => {
  test('pops tracking_value_ids and keeps the other values', () => {
    const commands = [[0, 0, { old_value_char: 'A' }]] as const;
    const plan = planMessageCreate([
      { body: 'hello', tracking_value_ids: commands },
      { body: 'plain' },
    ]);
    expect(plan.values).toEqual([{ body: 'hello' }, { body: 'plain' }]);
    expect(plan.trackingCommands).toEqual([commands, []]);
  });

  test('a missing tracking_value_ids is an empty command list', () => {
    const plan = planMessageCreate([{ body: 'plain', tracking_value_ids: null }]);
    expect(plan.trackingCommands).toEqual([[]]);
  });

  test('does not mutate the input values', () => {
    const values = { body: 'hello', tracking_value_ids: [[0, 0, { old_value_char: 'A' }]] };
    planMessageCreate([values]);
    expect(values.tracking_value_ids).toEqual([[0, 0, { old_value_char: 'A' }]]);
  });
});

describe('planTrackingData', () => {
  test('a create command is stripped and linked to its message', () => {
    const plan = planTrackingData([
      { messageId: 7, commands: [[0, 0, { old_value_char: 'A', new_value_char: 'B' }]] },
    ]);
    expect(plan.creates).toEqual([
      { old_value_char: 'A', new_value_char: 'B', mail_message_id: 7 },
    ]);
    expect(plan.writes).toEqual([]);
  });

  test('only the listed input keys are stripped', () => {
    const plan = planTrackingData([
      {
        messageId: 7,
        commands: [
          [
            0,
            0,
            {
              field_name: 'name',
              field_label: 'Name',
              field_type: 'char',
              new_value: 'B',
              old_value: 'A',
              company_name: 'ACME',
              old_value_char: 'A',
              new_value_char: 'B',
              field_info: { name: 'name' },
            },
          ],
        ],
      },
    ]);
    expect(plan.creates).toEqual([
      {
        old_value_char: 'A',
        new_value_char: 'B',
        field_info: { name: 'name' },
        mail_message_id: 7,
      },
    ]);
  });

  test('does not mutate the command values', () => {
    const trackingValues = { field_name: 'name', old_value_char: 'A' };
    planTrackingData([{ messageId: 7, commands: [[0, 0, trackingValues]] }]);
    expect(trackingValues).toEqual({ field_name: 'name', old_value_char: 'A' });
  });

  test('only length 3 and operation 0 make a create', () => {
    const plan = planTrackingData([
      {
        messageId: 7,
        commands: [
          [0, 5, { old_value_char: 'A' }],
          [1, 0, { old_value_char: 'B' }],
          [0, 0],
        ],
      },
    ]);
    expect(plan.creates).toEqual([{ old_value_char: 'A', mail_message_id: 7 }]);
    expect(plan.writes).toEqual([
      {
        messageId: 7,
        commands: [
          [1, 0, { old_value_char: 'B' }],
          [0, 0],
        ],
      },
    ]);
  });

  test('other commands are written back per message', () => {
    const plan = planTrackingData([
      {
        messageId: 3,
        commands: [
          [1, 5, { field_info: { name: 'name' } }],
          [4, 6],
          [2, 7],
        ],
      },
    ]);
    expect(plan.creates).toEqual([]);
    expect(plan.writes).toEqual([
      {
        messageId: 3,
        commands: [
          [1, 5, { field_info: { name: 'name' } }],
          [4, 6],
          [2, 7],
        ],
      },
    ]);
  });

  test('a message without commands produces nothing', () => {
    expect(planTrackingData([{ messageId: 1 }, { messageId: 2, commands: [] }])).toEqual({
      creates: [],
      writes: [],
    });
  });

  test('creates and writes keep message order', () => {
    const plan = planTrackingData([
      {
        messageId: 1,
        commands: [
          [0, 0, { new_value_char: 'A' }],
          [2, 9],
        ],
      },
      { messageId: 2, commands: [[0, 0, { new_value_char: 'B' }]] },
    ]);
    expect(plan.creates).toEqual([
      { new_value_char: 'A', mail_message_id: 1 },
      { new_value_char: 'B', mail_message_id: 2 },
    ]);
    expect(plan.writes).toEqual([{ messageId: 1, commands: [[2, 9]] }]);
  });
});

describe('planMessageCopyTracking', () => {
  test('changing message_type on a message with tracking values is refused', () => {
    const plan = planMessageCopyTracking({
      defaultMessageType: 'notification',
      hasTrackingValues: true,
      trackingValues: [{ old_value_char: 'A' }],
    });
    expect(plan.error).toBe(MESSAGE_COPY_TRACKING_ERROR);
    expect(plan.trackingValueIds).toEqual([[0, 0, { old_value_char: 'A' }]]);
  });

  test('a tracking message type or no message_type default is allowed', () => {
    expect(
      planMessageCopyTracking({
        defaultMessageType: 'tracking',
        hasTrackingValues: true,
        trackingValues: [],
      }).error,
    ).toBeNull();
    expect(
      planMessageCopyTracking({ hasTrackingValues: true, trackingValues: [] }).error,
    ).toBeNull();
  });

  test('a null message_type is Odoo None and counts as a change', () => {
    expect(
      planMessageCopyTracking({
        defaultMessageType: null,
        hasTrackingValues: true,
        trackingValues: [],
      }).error,
    ).toBe(MESSAGE_COPY_TRACKING_ERROR);
  });

  test('a message without tracking values can change type', () => {
    expect(
      planMessageCopyTracking({
        defaultMessageType: 'notification',
        hasTrackingValues: false,
        trackingValues: [],
      }).error,
    ).toBeNull();
  });

  test('tracking values are always copied as create commands', () => {
    const plan = planMessageCopyTracking({
      hasTrackingValues: true,
      trackingValues: [{ old_value_char: 'A' }, { old_value_char: 'B' }],
    });
    expect(plan.trackingValueIds).toEqual([
      [0, 0, { old_value_char: 'A' }],
      [0, 0, { old_value_char: 'B' }],
    ]);
  });
});

describe('filterEmptyMessagesWithoutTracking', () => {
  const emptyValues = {
    body: null,
    attachmentCount: 0,
    endedPollCount: 0,
    startedPollCount: 0,
    subtypeDescription: null,
  };

  test('keeps empty messages without tracking values', () => {
    const messages: EmptyTrackingMessage[] = [
      { id: 1, emptyValues, hasTrackingValues: false },
      { id: 2, emptyValues: { ...emptyValues, body: '' }, hasTrackingValues: false },
    ];
    expect(filterEmptyMessagesWithoutTracking(messages)).toEqual([1, 2]);
  });

  test('removes empty messages that carry tracking values', () => {
    const messages: EmptyTrackingMessage[] = [
      { id: 1, emptyValues, hasTrackingValues: true },
      { id: 2, emptyValues, hasTrackingValues: false },
    ];
    expect(filterEmptyMessagesWithoutTracking(messages)).toEqual([2]);
  });

  test('non-empty messages are never kept', () => {
    const messages: EmptyTrackingMessage[] = [
      { id: 1, emptyValues: { ...emptyValues, body: '<p>Hello</p>' }, hasTrackingValues: false },
      { id: 2, emptyValues: { ...emptyValues, attachmentCount: 1 }, hasTrackingValues: true },
    ];
    expect(filterEmptyMessagesWithoutTracking(messages)).toEqual([]);
  });
});
