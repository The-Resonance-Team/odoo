// Pure ports of Odoo 20 website_livechat webclient decisions
// (controllers/webclient.py). ORM, cookies and store serialization are out of scope.

export type PendingChatLookupInput = {
  hasVisitor: boolean;
  visitorPartnerId: number | bigint | null;
  hasPendingChatRequest: boolean;
};

export function canLinkVisitorToPendingChat(input: PendingChatLookupInput): boolean {
  return input.hasVisitor && input.hasPendingChatRequest && input.visitorPartnerId === null;
}

export type GuestMemberSwapPlan =
  | {
      action: 'replace_guest_member';
      unlinkMemberId: number | bigint;
      createGuestId: number | bigint;
    }
  | { action: 'set_auth_cookie'; guestId: number | bigint }
  | { action: 'none' };

export function planGuestMemberSwap(options: {
  currentGuestId: number | bigint | null;
  channelGuestMemberId: number | bigint | null;
  channelGuestId: number | bigint | null;
}): GuestMemberSwapPlan {
  if (options.channelGuestMemberId === null || options.channelGuestId === null) {
    return { action: 'none' };
  }
  if (options.currentGuestId !== null && options.currentGuestId !== options.channelGuestId) {
    return {
      action: 'replace_guest_member',
      unlinkMemberId: options.channelGuestMemberId,
      createGuestId: options.currentGuestId,
    };
  }
  if (options.currentGuestId === null) {
    return { action: 'set_auth_cookie', guestId: options.channelGuestId };
  }
  return { action: 'none' };
}

export const PENDING_CHAT_REQUEST_DOMAIN = {
  channelType: 'livechat',
  livechatEndDt: false,
  hasMessage: true,
  isPendingChatRequest: true,
} as const;
