// Pure ports of Odoo 20 website_livechat WebsiteVisitor behavior
// (models/website_visitor.py). ORM searches, access checks, bus actions and
// message creation are out of scope.

export function visitorDisplayName(options: {
  visitorId: number | bigint;
  countryName: string | null;
}): string {
  if (options.countryName) {
    return `Visitor #${options.visitorId} (${options.countryName})`;
  }
  return `Visitor #${options.visitorId}`;
}

export function visitorGuestName(visitorId: number | bigint): string {
  return `Visitor #${visitorId}`;
}

export function chatRequestChannelName(options: {
  visitorName: string;
  operatorLivechatUsername: string | null;
  operatorName: string;
}): string {
  const operatorLabel = options.operatorLivechatUsername || options.operatorName;
  return [options.visitorName, operatorLabel].join(', ');
}

export type ChatRequestMemberPlan =
  | { type: 'partner'; partnerId: number | bigint; livechatMemberType: 'agent' | 'visitor' }
  | {
      type: 'guest';
      guest: {
        countryId: number | bigint | null;
        lang: string;
        name: string;
        timezone: string | null;
      };
      livechatMemberType: 'visitor';
    };

export type ChatRequestChannelPlan = {
  isPendingChatRequest: true;
  livechatChannelId: number | bigint;
  channelMembers: ChatRequestMemberPlan[];
  channelType: 'livechat';
  countryId: number | bigint | null;
  name: string;
  livechatVisitorId: number | bigint;
};

export type ChatRequestPlanResult =
  | { ok: true; channels: ChatRequestChannelPlan[] }
  | { ok: false; error: 'unavailable' | 'missing_channel'; websiteName?: string };

export function planChatRequest(options: {
  unavailableVisitorCount: number;
  visitors: ReadonlyArray<{
    id: number | bigint;
    countryId: number | bigint | null;
    countryName: string | null;
    partnerId: number | bigint | null;
    timezone: string | null;
    websiteId: number | bigint;
    websiteName: string;
    websiteChannelId: number | bigint | null;
  }>;
  operatorPartnerId: number | bigint;
  operatorLivechatUsername: string | null;
  operatorName: string;
  langCode: string;
}): ChatRequestPlanResult {
  if (options.unavailableVisitorCount > 0) {
    return { ok: false, error: 'unavailable' };
  }
  for (const visitor of options.visitors) {
    if (visitor.websiteChannelId === null) {
      return { ok: false, error: 'missing_channel', websiteName: visitor.websiteName };
    }
  }

  const channels: ChatRequestChannelPlan[] = options.visitors.map((visitor) => {
    const visitorName = visitorDisplayName({
      visitorId: visitor.id,
      countryName: visitor.countryName,
    });
    const members: ChatRequestMemberPlan[] = [
      {
        type: 'partner',
        partnerId: options.operatorPartnerId,
        livechatMemberType: 'agent',
      },
    ];
    if (visitor.partnerId !== null) {
      members.push({
        type: 'partner',
        partnerId: visitor.partnerId,
        livechatMemberType: 'visitor',
      });
    } else {
      members.push({
        type: 'guest',
        guest: {
          countryId: visitor.countryId,
          lang: options.langCode,
          name: visitorGuestName(visitor.id),
          timezone: visitor.timezone,
        },
        livechatMemberType: 'visitor',
      });
    }
    return {
      isPendingChatRequest: true,
      livechatChannelId: visitor.websiteChannelId as number | bigint,
      channelMembers: members,
      channelType: 'livechat',
      countryId: visitor.countryId,
      name: chatRequestChannelName({
        visitorName,
        operatorLivechatUsername: options.operatorLivechatUsername,
        operatorName: options.operatorName,
      }),
      livechatVisitorId: visitor.id,
    };
  });

  return { ok: true, channels };
}

export function computeSessionCount(channelHasMessages: ReadonlyArray<boolean>): number {
  let count = 0;
  for (const hasMessages of channelHasMessages) {
    if (hasMessages) {
      count += 1;
    }
  }
  return count;
}

export type MergeVisitorPartnerCommand =
  | { command: 3; partnerId: number | bigint }
  | { command: 4; partnerId: number | bigint };

export function mergeVisitorPartnerCommands(options: {
  publicPartnerId: number | bigint;
  targetPartnerId: number | bigint;
}): MergeVisitorPartnerCommand[] {
  return [
    { command: 3, partnerId: options.publicPartnerId },
    { command: 4, partnerId: options.targetPartnerId },
  ];
}

export type GuestLivechatLinkPlan = {
  channelIdsToLink: Array<number | bigint>;
  countryId: number | bigint | null;
};

export function planGuestLivechatLinkOnUpsert(options: {
  upsert: 'inserted' | 'updated';
  hasGuest: boolean;
  guestLivechatChannelIds: ReadonlyArray<number | bigint>;
  visitorCountryId: number | bigint | null;
}): GuestLivechatLinkPlan | null {
  if (options.upsert !== 'inserted' || !options.hasGuest) {
    return null;
  }
  return {
    channelIdsToLink: [...options.guestLivechatChannelIds],
    countryId: options.visitorCountryId,
  };
}
