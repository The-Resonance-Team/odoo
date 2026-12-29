// Pure ports of crm.lead access values.
// Source: odoo-old/addons/website_crm_partner_assign/models/crm_lead.py
//   _get_access_action :332-355
//   _mail_get_operation_for_mail_message_operation :357-367
// Access checks, the action lookup and the mail thread stay in the caller.

export interface LeadAccessActionInput {
  readonly accessUid: bigint | null;
  /** `self.check_access('read')` as the current user succeeds. */
  readonly canRead: boolean;
  /** `self.with_user(access_user).check_access('read')` succeeds. */
  readonly accessUserCanRead: boolean;
  readonly isShareUser: boolean;
  readonly forceWebsite: boolean;
  readonly leadId: bigint;
}

export interface LeadAccessAction {
  readonly type: 'ir.actions.act_url';
  readonly url: string;
}

/**
 * `_get_access_action` (crm_lead.py:332-355): portal (share) users, or a
 * forced website, get the online opportunity URL when they can read it.
 * Returns null where Odoo falls back to the parent action.
 */
export function computeLeadAccessAction(input: LeadAccessActionInput): LeadAccessAction | null {
  let readable = input.canRead;
  if (input.accessUid !== null) {
    if (!input.canRead) {
      return null;
    }
    readable = input.accessUserCanRead;
  }
  if ((input.isShareUser || input.forceWebsite) && readable) {
    return { type: 'ir.actions.act_url', url: `/my/opportunity/${input.leadId}` };
  }
  return null;
}

export interface MailOperationDomain {
  readonly field: 'partner_assigned_id';
  readonly operator: 'child_of';
  readonly value: bigint;
}

export interface MailOperation {
  readonly domain?: MailOperationDomain;
  readonly operation: string;
}

/**
 * `_mail_get_operation_for_mail_message_operation` (crm_lead.py:357-367):
 * on create, assigned partners may post with read access, so a read
 * operation on the assigned-partner tree is prepended to the parent ones.
 */
export function computeMailMessageOperations(input: {
  readonly messageOperation: string;
  readonly commercialPartnerId: bigint;
  readonly parentOperations: readonly MailOperation[];
}): MailOperation[] {
  const operations = input.parentOperations.map((operation) => ({ ...operation }));
  if (input.messageOperation !== 'create') {
    return operations;
  }
  return [
    {
      domain: {
        field: 'partner_assigned_id',
        operator: 'child_of',
        value: input.commercialPartnerId,
      },
      operation: 'read',
    },
    ...operations,
  ];
}
