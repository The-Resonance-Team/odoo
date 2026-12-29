// Canonical demo data shipped by website_hr_recruitment_livechat.
// Source: odoo-old/addons/website_hr_recruitment_livechat/
//   data/website_hr_recruitment_livechat_chatbot_demo.xml (pinned 67611077d3ee).

export interface ChatbotScriptStepSpec {
  readonly xmlId: string;
  readonly sequence: number;
  readonly stepType:
    | 'text'
    | 'question_selection'
    | 'question_email'
    | 'question_phone'
    | 'forward_operator'
    | 'free_input_single'
    | 'free_input_multi';
  readonly message: string;
  /** xmlIds of triggering answers; empty means no trigger condition. */
  readonly triggeringAnswerXmlIds: readonly string[];
}

export const JOBS_BOT_SCRIPT_STEPS: readonly ChatbotScriptStepSpec[] = [
  {
    xmlId: 'chatbot_script_website_hr_recruitment_welcome',
    sequence: 1,
    stepType: 'free_input_single',
    message: 'Hello, can I help you find the perfect job?',
    triggeringAnswerXmlIds: [],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_department',
    sequence: 2,
    stepType: 'question_selection',
    message: 'What kind of job are you looking for?',
    triggeringAnswerXmlIds: [],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_sales_community_position',
    sequence: 3,
    stepType: 'text',
    message: 'We have a community manager position in stock, it should fit your needs!',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_department_sales'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_sales_chat_hr',
    sequence: 4,
    stepType: 'question_selection',
    message: 'Do you want to chat with one of our HR about this job?',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_department_sales'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_sales_chat_hr_yes_forward',
    sequence: 5,
    stepType: 'forward_operator',
    message: 'You will be forwarded to one of our HR agent.',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_sales_chat_hr_yes'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_sales_noon_available',
    sequence: 6,
    stepType: 'text',
    message: 'Hu-ho, it looks like none of our operators are available 🙁',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_sales_chat_hr_yes'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_sales_mail',
    sequence: 7,
    stepType: 'question_email',
    message: 'Would you mind leaving your email address so that we can reach you back?',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_sales_chat_hr_yes'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_sales_thanks',
    sequence: 8,
    stepType: 'text',
    message: 'Thank you, you should hear back from us very soon!',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_sales_chat_hr_yes'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_sales_chat_end',
    sequence: 6,
    stepType: 'text',
    message: 'There you go, have a look.',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_sales_chat_hr_no'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_details_service',
    sequence: 3,
    stepType: 'question_selection',
    message: 'What are you looking for into the Services Department?',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_department_services'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_services_community_position',
    sequence: 4,
    stepType: 'text',
    message: 'We have a community manager position in stock, it should fit your needs!',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_services_answser_social_media'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_service_community_chat_hr',
    sequence: 5,
    stepType: 'question_selection',
    message: 'Do you want to chat with one of our HR about this job?',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_services_answser_social_media'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_services_community_chat_hr_yes_forward',
    sequence: 5,
    stepType: 'forward_operator',
    message: 'You will be forwarded to one of our HR agent.',
    triggeringAnswerXmlIds: [
      'chatbot_script_website_hr_recruitment_services_community_chat_hr_yes',
    ],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_services_community_noon_available',
    sequence: 6,
    stepType: 'text',
    message: 'Hu-ho, it looks like none of our operators are available 🙁',
    triggeringAnswerXmlIds: [
      'chatbot_script_website_hr_recruitment_services_community_chat_hr_yes',
    ],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_services_community_mail',
    sequence: 7,
    stepType: 'question_email',
    message: 'Would you mind leaving your email address so that we can reach you back?',
    triggeringAnswerXmlIds: [
      'chatbot_script_website_hr_recruitment_services_community_chat_hr_yes',
    ],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_services_community_thanks',
    sequence: 8,
    stepType: 'text',
    message: 'Thank you, you should hear back from us very soon!',
    triggeringAnswerXmlIds: [
      'chatbot_script_website_hr_recruitment_services_community_chat_hr_yes',
    ],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_service_community_chat_end',
    sequence: 6,
    stepType: 'text',
    message: 'There you go, have a look.',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_service_community_chat_hr_no'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_services_consultant_position',
    sequence: 4,
    stepType: 'text',
    message: 'We have a consultant position in stock, it should fit your needs!',
    triggeringAnswerXmlIds: [
      'chatbot_script_website_hr_recruitment_services_answser_master_product',
    ],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_services_consultant_chat_hr',
    sequence: 5,
    stepType: 'question_selection',
    message: 'Do you want to chat with one of our HR about this job?',
    triggeringAnswerXmlIds: [
      'chatbot_script_website_hr_recruitment_services_answser_master_product',
    ],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_services_consultant_chat_hr_yes_forward',
    sequence: 5,
    stepType: 'forward_operator',
    message: 'You will be forwarded to one of our HR agent.',
    triggeringAnswerXmlIds: [
      'chatbot_script_website_hr_recruitment_services_consultant_chat_hr_yes',
    ],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_services_consultant_noon_available',
    sequence: 6,
    stepType: 'text',
    message: 'Hu-ho, it looks like none of our operators are available 🙁',
    triggeringAnswerXmlIds: [
      'chatbot_script_website_hr_recruitment_services_consultant_chat_hr_yes',
    ],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_services_consultant_mail',
    sequence: 7,
    stepType: 'question_email',
    message: 'Would you mind leaving your email address so that we can reach you back?',
    triggeringAnswerXmlIds: [
      'chatbot_script_website_hr_recruitment_services_consultant_chat_hr_yes',
    ],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_services_consultant_thanks',
    sequence: 8,
    stepType: 'text',
    message: 'Thank you, you should hear back from us very soon!',
    triggeringAnswerXmlIds: [
      'chatbot_script_website_hr_recruitment_services_consultant_chat_hr_yes',
    ],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_service_consultant_chat_end',
    sequence: 6,
    stepType: 'text',
    message: 'There you go, have a look.',
    triggeringAnswerXmlIds: [
      'chatbot_script_website_hr_recruitment_services_consultant_chat_hr_no',
    ],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_rd_dev_position',
    sequence: 3,
    stepType: 'text',
    message: 'We have an experienced developer position in stock, it should fit your needs!',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_department_rd'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_rd_chat_hr',
    sequence: 4,
    stepType: 'question_selection',
    message: 'Do you want to chat with one of our HR about this job?',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_department_rd'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_rd_chat_hr_yes_forward',
    sequence: 5,
    stepType: 'forward_operator',
    message: 'You will be forwarded to one of our HR agent.',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_rd_chat_hr_yes'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_rd_noon_available',
    sequence: 6,
    stepType: 'text',
    message: 'Hu-ho, it looks like none of our operators are available 🙁',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_rd_chat_hr_yes'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_rd_mail',
    sequence: 7,
    stepType: 'question_email',
    message: 'Would you mind leaving your email address so that we can reach you back?',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_rd_chat_hr_yes'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_rd_thanks',
    sequence: 8,
    stepType: 'text',
    message: 'Thank you, you should hear back from us very soon!',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_rd_chat_hr_yes'],
  },
  {
    xmlId: 'chatbot_script_website_hr_recruitment_rd_chat_end',
    sequence: 5,
    stepType: 'text',
    message: 'There you go, have a look.',
    triggeringAnswerXmlIds: ['chatbot_script_website_hr_recruitment_rd_chat_hr_no'],
  },
];
