// Pure ports of odoo-old/addons/website_sale_project/models/withdrawal_request.py
// (pinned 67611077d3ee) and data/website_sale_project_data.xml.
// Plain values only: recordsets, ORM create/write, mail templates, chatter posts
// and the formbuilder_whitelist ORM call stay with the caller.

/** The two field names _blacklisted_fields appends (withdrawal_request.py:18-19). */
export const WITHDRAWAL_PROJECT_BLACKLISTED_FIELDS = ['project_id', 'task_id'] as const;

/** The ir.model.fields.formbuilder_whitelist arguments in data/website_sale_project_data.xml:3-6. */
export const WEBSITE_SALE_PROJECT_FORMBUILDER_WHITELIST = {
  model: 'withdrawal.request',
  fields: ['project_id'],
} as const;

/**
 * WithdrawalRequest._blacklisted_fields (withdrawal_request.py:18-19):
 * [*super()._blacklisted_fields(), "project_id", "task_id"].
 * No deduplication: Odoo's list unpacking keeps any duplicates from super().
 */
export function withdrawalProjectBlacklistedFields(baseFields: readonly string[]): string[] {
  return [...baseFields, ...WITHDRAWAL_PROJECT_BLACKLISTED_FIELDS];
}

export interface WithdrawalTaskCreationInput {
  /** withdrawal.request.project_id id; null when no project is set. */
  readonly projectId: bigint | number | null | undefined;
  /** withdrawal.request.order_reference, already resolved from the order name. */
  readonly orderReference: string;
  /** withdrawal.request.log_message, already resolved from the form input. */
  readonly logMessage: string;
}

/** The project.task values _notify_withdrawal_request passes to create(). */
export interface WithdrawalTaskValues {
  readonly name: string;
  readonly projectId: bigint | number;
  /** nl2br_enclose(log_message, "p"): HTML-escaped, newlines as <br>\n, wrapped in <p>. */
  readonly description: string;
}

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&#34;',
  "'": '&#39;',
};

// odoo/addons/base/models/ir_qweb_fields.py:22-36 (escape_silent + nl2br + nl2br_enclose).
function nl2brEnclose(text: string, enclosureTag = 'p'): string {
  const escaped = text.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] as string);
  return '<' + enclosureTag + '>' + escaped.replace(/\n/g, '<br>\n') + '</' + enclosureTag + '>';
}

/**
 * The task creation decision of WithdrawalRequest._notify_withdrawal_request
 * (withdrawal_request.py:21-34). Odoo guards on self.project_id and
 * self.project_id.id != 0: no project or the id-0 sentinel plans no task.
 * The task create() and the super() notification call stay with the caller.
 */
export function planWithdrawalTaskCreation(
  input: WithdrawalTaskCreationInput,
): WithdrawalTaskValues | null {
  if (input.projectId == null || input.projectId === 0 || input.projectId === 0n) {
    return null;
  }
  return {
    name: 'Withdrawal Request ' + input.orderReference,
    projectId: input.projectId,
    description: nl2brEnclose(input.logMessage, 'p'),
  };
}

export interface WithdrawalTaskCommentInput {
  /** withdrawal.request.task_id id; null when no task was created. */
  readonly taskId: bigint | number | null | undefined;
  /** mail_content["subject"] from _send_confirmation_customer. */
  readonly subject: string;
  /** mail_content["body"] from _send_confirmation_customer. */
  readonly body: string;
}

/** The task chatter post planned by _log_mail_sent_to_customer (:36-45). */
export interface WithdrawalTaskComment {
  readonly taskId: bigint | number;
  readonly subject: string;
  readonly body: string;
  readonly messageType: 'comment';
  readonly subtypeXmlid: 'mail.mt_comment';
}

/**
 * WithdrawalRequest._log_mail_sent_to_customer (withdrawal_request.py:36-45):
 * when task_id is set, post the customer mail as a comment on the task's chatter.
 * Odoo tests "if self.task_id:" (recordset truthiness, unlike the explicit
 * ".id != 0" guard in _notify_withdrawal_request). The super() order post is
 * the caller's.
 */
export function planWithdrawalTaskComment(
  input: WithdrawalTaskCommentInput,
): WithdrawalTaskComment | null {
  if (input.taskId == null) {
    return null;
  }
  return {
    taskId: input.taskId,
    subject: input.subject,
    body: input.body,
    messageType: 'comment',
    subtypeXmlid: 'mail.mt_comment',
  };
}

/**
 * Website._get_website_form_signature_fields (withdrawal_request.py:51-56):
 * appends 'project_id' to super()'s tuple for 'withdrawal.request' only.
 * For that model super() comes from website_sale, which already appends
 * 'recipient_emails' (addons/website_sale/models/withdrawal_request.py:153-157).
 */
export function withdrawalRequestSignatureFields(
  modelName: string,
  baseSignedFields: readonly string[],
): string[] {
  return modelName === 'withdrawal.request'
    ? [...baseSignedFields, 'project_id']
    : [...baseSignedFields];
}
