// Pure ports of Odoo 20 website_livechat website/ir_http/controller decisions
// (models/website.py, models/ir_http.py, controllers/main.py,
// models/im_livechat_channel.py). ORM, HTTP, bus and rendering are out of scope.

export function computeFrontendTranslationModules(modules: ReadonlyArray<string>): string[] {
  return [...modules, 'im_livechat'];
}

export function computeLivechatChannelInfo<T>(options: {
  hasChannel: boolean;
  channelInfo: T;
}): T | Record<string, never> {
  if (!options.hasChannel) {
    return {};
  }
  return options.channelInfo;
}

export function websiteLivechatGuestName(visitorId: number | bigint | null): string | null {
  if (visitorId === null) {
    return null;
  }
  return `Visitor #${visitorId}`;
}

export type WebsiteChannelRulePlan = {
  channelId: number | bigint;
  action: 'display_button';
  chatbotScriptId: number | bigint;
  chatbotEnabledCondition: 'always';
};

export function planWebsiteChannelRules(options: {
  channelIds: ReadonlyArray<number | bigint>;
  botScriptId: number | bigint | null;
}): WebsiteChannelRulePlan[] {
  if (options.botScriptId === null) {
    return [];
  }
  return options.channelIds.map((channelId) => ({
    channelId,
    action: 'display_button',
    chatbotScriptId: options.botScriptId as number | bigint,
    chatbotEnabledCondition: 'always',
  }));
}

export function channelCreatedNotificationMessage(channelName: string): string {
  return `Channel created: ${channelName}`;
}

export type PendingChatCloseDomainInput = {
  visitorId: number | bigint;
};

export function pendingChatDomain(
  input: PendingChatCloseDomainInput,
): Array<[string, string, unknown]> {
  return [
    ['is_pending_chat_request', '=', true],
    ['livechat_visitor_id', '=', input.visitorId],
    ['livechat_end_dt', '=', false],
  ];
}
