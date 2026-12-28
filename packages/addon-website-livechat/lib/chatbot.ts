// Pure ports of Odoo 20 website_livechat chatbot behavior
// (models/chatbot_script.py, models/chatbot_script_step.py,
// controllers/chatbot.py). ORM, HTTP, bus and template rendering are out of scope.

export type CustomerValues = {
  email?: string | null;
  phone?: string | null;
  country?: { id: number | bigint } | null | false;
  [key: string]: unknown;
};

export type VisitorContactValues = {
  email: string | null;
  mobile: string | null;
  countryId: number | bigint | null;
};

export function mergeChatbotCustomerValues(options: {
  values: CustomerValues;
  visitor: VisitorContactValues | null;
}): CustomerValues {
  const merged: CustomerValues = { ...options.values };
  const visitor = options.visitor;
  if (!visitor) {
    return merged;
  }
  if (!merged.email && visitor.email) {
    merged.email = visitor.email;
  }
  if (!merged.phone && visitor.mobile) {
    merged.phone = visitor.mobile;
  }
  merged.country = visitor.countryId !== null ? { id: visitor.countryId } : false;
  return merged;
}

export function chatbotTestScriptUrl(chatbotScriptId: number | bigint): string {
  return `/chatbot/${chatbotScriptId}/test`;
}

export type ChatbotTestMemberPlan = {
  partnerId: number | bigint;
  livechatMemberType: 'bot' | 'visitor';
  unpinAfterLastInterestSeconds?: number;
};

export type ChatbotTestChannelPlan = {
  channelType: 'livechat';
  name: string;
  chatbotCurrentStepId: number | bigint;
  members: ChatbotTestMemberPlan[];
};

export function planChatbotTestChannel(options: {
  chatbotScriptTitle: string;
  chatbotScriptOperatorPartnerId: number | bigint;
  currentUserPartnerId: number | bigint;
  welcomeStepId: number | bigint;
}): ChatbotTestChannelPlan {
  return {
    channelType: 'livechat',
    name: options.chatbotScriptTitle,
    chatbotCurrentStepId: options.welcomeStepId,
    members: [
      {
        partnerId: options.chatbotScriptOperatorPartnerId,
        livechatMemberType: 'bot',
        // Odoo sets unpin_dt=now and last_interest_dt=now-30s so the channel is unpinned.
        unpinAfterLastInterestSeconds: 30,
      },
      {
        partnerId: options.currentUserPartnerId,
        livechatMemberType: 'visitor',
      },
    ],
  };
}
