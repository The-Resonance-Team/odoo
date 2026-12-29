// Canonical demo data shipped by website_hr_recruitment_livechat.
// Source: odoo-old/addons/website_hr_recruitment_livechat/
//   __manifest__.py and data/website_hr_recruitment_livechat_chatbot_demo.xml
// (pinned Odoo 20 checkout, 67611077d3ee). The XML ids/model refs are Odoo
// external identifiers kept as documentation; the runtime ORM records are not
// ported.

import type { LivechatChannelRule } from './channel-rule';

import { JOBS_BOT_SCRIPT_STEPS, type ChatbotScriptStepSpec } from './jobs-bot-steps';

export type { ChatbotScriptStepSpec } from './jobs-bot-steps';

export interface ChatbotScriptAnswerSpec {
  readonly xmlId: string;
  readonly name: string;
  readonly sequence: number;
  readonly stepXmlId: string;
  /** Job website URL redirect when set (Odoo stores a link). */
  readonly redirectLinkJobXmlId?: string;
}

export interface ChatbotScriptSpec {
  readonly xmlId: string;
  readonly title: string;
  readonly imagePath: string;
  readonly steps: readonly ChatbotScriptStepSpec[];
  readonly answers: readonly ChatbotScriptAnswerSpec[];
}

export const JOBS_BOT_SCRIPT_XML_ID = 'chatbot_script_website_hr_recruitment';

/**
 * The "Jobs Bot" chatbot script (demo data). Messages are the English source
 * strings from the Odoo demo XML; translations live in i18n .po files (not
 * ported).
 */
export const JOBS_BOT_SCRIPT: ChatbotScriptSpec = {
  xmlId: JOBS_BOT_SCRIPT_XML_ID,
  title: 'Jobs Bot',
  imagePath: 'mail/static/src/img/odoobot.webp',
  steps: JOBS_BOT_SCRIPT_STEPS,
  answers: [
    {
      xmlId: 'chatbot_script_website_hr_recruitment_department_sales',
      name: 'Sales',
      sequence: 1,
      stepXmlId: 'chatbot_script_website_hr_recruitment_department',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_sales_chat_hr_yes',
      name: 'Yes please!',
      sequence: 1,
      stepXmlId: 'chatbot_script_website_hr_recruitment_sales_chat_hr',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_sales_chat_hr_no',
      name: 'No I will discover by myself!',
      sequence: 2,
      stepXmlId: 'chatbot_script_website_hr_recruitment_sales_chat_hr',
      redirectLinkJobXmlId: 'hr.job_marketing',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_department_services',
      name: 'Services',
      sequence: 2,
      stepXmlId: 'chatbot_script_website_hr_recruitment_department',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_services_answser_social_media',
      name: 'Manage social media',
      sequence: 1,
      stepXmlId: 'chatbot_script_website_hr_recruitment_details_service',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_services_community_chat_hr_yes',
      name: 'Yes please!',
      sequence: 1,
      stepXmlId: 'chatbot_script_website_hr_recruitment_service_community_chat_hr',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_service_community_chat_hr_no',
      name: 'No I will discover by myself!',
      sequence: 2,
      stepXmlId: 'chatbot_script_website_hr_recruitment_service_community_chat_hr',
      redirectLinkJobXmlId: 'hr.job_marketing',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_services_answser_master_product',
      name: 'Master the product',
      sequence: 2,
      stepXmlId: 'chatbot_script_website_hr_recruitment_details_service',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_services_consultant_chat_hr_yes',
      name: 'Yes please!',
      sequence: 1,
      stepXmlId: 'chatbot_script_website_hr_recruitment_services_consultant_chat_hr',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_services_consultant_chat_hr_no',
      name: 'No I will discover by myself!',
      sequence: 2,
      stepXmlId: 'chatbot_script_website_hr_recruitment_services_consultant_chat_hr',
      redirectLinkJobXmlId: 'hr.job_consultant',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_department_rd',
      name: 'R&D',
      sequence: 3,
      stepXmlId: 'chatbot_script_website_hr_recruitment_department',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_rd_chat_hr_yes',
      name: 'Yes please!',
      sequence: 1,
      stepXmlId: 'chatbot_script_website_hr_recruitment_rd_chat_hr',
    },
    {
      xmlId: 'chatbot_script_website_hr_recruitment_rd_chat_hr_no',
      name: 'No I will discover by myself!',
      sequence: 2,
      stepXmlId: 'chatbot_script_website_hr_recruitment_rd_chat_hr',
      redirectLinkJobXmlId: 'hr.job_developer',
    },
  ],
};

/**
 * The demo channel rule (website_hr_recruitmentlivechat_channel_rule_chatbot):
 * auto-opens the Jobs Bot on `/jobs` after 2 seconds.
 */
export const RECRUITMENT_JOBS_LIVECHAT_RULE: LivechatChannelRule = {
  regexUrl: '/jobs$',
  action: 'auto_popup',
  autoPopupTimer: 2,
  chatbotScriptId: JOBS_BOT_SCRIPT_XML_ID,
  chatbotEnabledCondition: 'always',
  countryIds: [],
  sequence: 10,
};
