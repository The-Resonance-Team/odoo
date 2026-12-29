// Pure ports of Odoo 20 website_livechat DiscussChannel behavior
// (models/discuss_channel.py). ORM, bus notifications and store serialization
// are out of scope.

export const VISITOR_LEFT_MESSAGE = 'Visitor left the conversation.';

export const VISITOR_CHAT_CANCELED_MESSAGE =
  'Live chat conversation closed automatically: the visitor started a new conversation with another agent.';

export function visitorLeftMessage(visitorId: number | bigint | null): string {
  if (visitorId === null) {
    return VISITOR_LEFT_MESSAGE;
  }
  return `Visitor #${visitorId} left the conversation.`;
}

export function visitorLeaveMessage(options: {
  visitorId: number | bigint | null;
  cancel: boolean;
}): string {
  if (options.cancel) {
    return VISITOR_CHAT_CANCELED_MESSAGE;
  }
  return visitorLeftMessage(options.visitorId);
}

export function isRequestedByOperator(options: {
  channelCreateUid: number | bigint | null;
  agentPartnerUserIds: ReadonlyArray<number | bigint>;
}): boolean {
  const { channelCreateUid, agentPartnerUserIds } = options;
  if (channelCreateUid === null) {
    return false;
  }
  return agentPartnerUserIds.includes(channelCreateUid);
}

export function shouldUpdateVisitorLastVisit(options: {
  channelCount: number;
  hasVisitor: boolean;
  authorIsAgent: boolean;
}): boolean {
  return options.channelCount === 1 && options.hasVisitor && !options.authorIsAgent;
}

export type PendingChatClosePlan = {
  message: string;
  isPendingChatRequest: false;
};

export function planPendingChatClose(options: {
  visitorId: number | bigint | null;
}): PendingChatClosePlan {
  return {
    message: visitorLeaveMessage({ visitorId: options.visitorId, cancel: true }),
    isPendingChatRequest: false,
  };
}
