// Pure port of the website_project WebsiteForm.extract_data override.
// Source: odoo-old/addons/website_project/controllers/main.py:48-72
// The super() extraction (website/controllers/form.py:151-248), the partner
// lookup (mail_thread._partner_find_from_emails_single, mail_thread.py:2072)
// and the sudo env are the caller's; this takes their results as values.

/** The `record` and `custom` entries of the extracted form data. */
export interface ExtractedFormData {
  readonly record: Record<string, unknown>;
  readonly custom: string;
}

/** The partner found for the submitted email (id only is needed). */
export interface PartnerRef {
  readonly id: bigint;
}

export interface TaskFormExtractInput {
  /** `model_sudo.model`. */
  readonly modelName: string;
  /** The raw submitted form values. */
  readonly values: Readonly<Record<string, unknown>>;
  /** The result of the website form `super().extract_data` call. */
  readonly data: ExtractedFormData;
  /** `_partner_find_from_emails_single([email_from], no_create=True)`, or null. */
  readonly partner: PartnerRef | null;
  /** `request.env.user._is_public()`. */
  readonly isPublicUser: boolean;
  /** `request.env.user.partner_id.id`, or null when the user has no partner. */
  readonly userPartnerId: bigint | null;
}

/** Python truthiness for the string/boolean/number values a form produces. */
function isTruthy(value: unknown): boolean {
  return Boolean(value);
}

/**
 * `extract_data` (main.py:48-72): for a project.task submission with an
 * email_from, the matched partner becomes the task partner and its customer,
 * company and (unless it is the connected user) phone values move from the
 * record into the custom text. Without a match, the partner is cleared and the
 * submitted phone, name and company are kept on the record. The input is not
 * mutated; Odoo's `pop` is applied to copies.
 */
export function extractTaskFormData(input: TaskFormExtractInput): ExtractedFormData {
  const record: Record<string, unknown> = { ...input.data.record };
  let custom = input.data.custom;
  const emailFrom = input.values.email_from;
  if (input.modelName !== 'project.task' || !isTruthy(emailFrom)) {
    return { record, custom };
  }

  record.email_from = emailFrom;
  if (input.partner) {
    record.partner_id = input.partner.id;
    const customFields = ['partner_name', 'partner_company_name'];
    if (input.isPublicUser || input.partner.id !== input.userPartnerId) {
      customFields.push('partner_phone');
    }
    const moved: string[] = [];
    for (const field of customFields) {
      if (isTruthy(record[field])) {
        moved.push(`${field} : ${String(record[field])}`);
        delete record[field];
      }
    }
    custom += '\n' + moved.join('\n');
  } else {
    record.partner_id = false;
    for (const field of ['partner_phone', 'partner_name', 'partner_company_name']) {
      if (isTruthy(input.values[field])) record[field] = input.values[field];
    }
  }
  return { record, custom };
}
