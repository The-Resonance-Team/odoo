import { describe, expect, test } from 'bun:test';

import {
  VISITOR_CHAT_CANCELED_MESSAGE,
  VISITOR_LEFT_MESSAGE,
  isRequestedByOperator,
  planPendingChatClose,
  shouldUpdateVisitorLastVisit,
  visitorLeaveMessage,
  visitorLeftMessage,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_livechat/models/discuss_channel.py
// _get_visitor_leave_message (:47-55), _store_channel_fields requested_by_operator (:35-41),
// message_post (:84-96). Expected values transcribed from the source.

describe('visitor leave messages (_get_visitor_leave_message, :47-55)', () => {
  test('normal leave includes the visitor id', () => {
    expect(visitorLeaveMessage({ visitorId: 42, cancel: false })).toBe(
      'Visitor #42 left the conversation.',
    );
    expect(visitorLeftMessage(42n)).toBe('Visitor #42 left the conversation.');
  });

  test('normal leave without a visitor id uses the generic message', () => {
    expect(visitorLeaveMessage({ visitorId: null, cancel: false })).toBe(VISITOR_LEFT_MESSAGE);
    expect(visitorLeftMessage(null)).toBe('Visitor left the conversation.');
  });

  test('cancel uses the automatic-close message regardless of visitor', () => {
    expect(visitorLeaveMessage({ visitorId: 42, cancel: true })).toBe(
      VISITOR_CHAT_CANCELED_MESSAGE,
    );
    expect(visitorLeaveMessage({ visitorId: null, cancel: true })).toBe(
      'Live chat conversation closed automatically: the visitor started a new conversation with another agent.',
    );
  });

  test('pending chat close plan marks the channel not pending and uses cancel message', () => {
    expect(planPendingChatClose({ visitorId: 7 })).toEqual({
      message: VISITOR_CHAT_CANCELED_MESSAGE,
      isPendingChatRequest: false,
    });
  });
});

describe('requested_by_operator (_store_channel_fields, :35-41)', () => {
  test('true when channel creator is one of the agent history partner users', () => {
    expect(isRequestedByOperator({ channelCreateUid: 5, agentPartnerUserIds: [2, 5, 9] })).toBe(
      true,
    );
  });

  test('false when creator is not an agent history user', () => {
    expect(isRequestedByOperator({ channelCreateUid: 5, agentPartnerUserIds: [2, 9] })).toBe(false);
  });

  test('false when creator is missing', () => {
    expect(isRequestedByOperator({ channelCreateUid: null, agentPartnerUserIds: [5] })).toBe(false);
  });
});

describe('message_post visitor last-visit guard (:84-96)', () => {
  test('updates only for a single visitor channel when author is not an agent', () => {
    expect(
      shouldUpdateVisitorLastVisit({ channelCount: 1, hasVisitor: true, authorIsAgent: false }),
    ).toBe(true);
  });

  test('does not update for agent messages, missing visitor, or multi-channel calls', () => {
    expect(
      shouldUpdateVisitorLastVisit({ channelCount: 1, hasVisitor: true, authorIsAgent: true }),
    ).toBe(false);
    expect(
      shouldUpdateVisitorLastVisit({ channelCount: 1, hasVisitor: false, authorIsAgent: false }),
    ).toBe(false);
    expect(
      shouldUpdateVisitorLastVisit({ channelCount: 2, hasVisitor: true, authorIsAgent: false }),
    ).toBe(false);
  });
});
