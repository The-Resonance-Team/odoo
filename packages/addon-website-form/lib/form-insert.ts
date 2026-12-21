// Pure port of the website form record and attachment insertion plans.
// Source: odoo-old/addons/website/controllers/form.py:250-284
// (insert_record) and :286-323 (insert_attachment). The ORM create/update,
// the attachment creation and the mail.message write stay in the caller.

import type { FieldsGet } from './form-fields';
import { htmlEscape } from './form-input-filters';

export interface CompanyInfo {
  name: string;
  email: string;
}

/** The translated template of insert_record (form.py:256). */
export const MAIL_MAIL_EMAIL_FROM_TEMPLATE = '"%(company)s form submission" <%(email)s>';

/** "Other Information:" title of the custom content (form.py:269). */
export const OTHER_INFORMATION_LABEL = 'Other Information:\n___________\n\n';

/** mail.mail replacement title (form.py:271). */
export const WEBSITE_MESSAGE_LABEL =
  'This message has been posted on your website!\n___________\n\n';

/** Metadata title (form.py:96). */
export const METADATA_LABEL = 'Metadata';

/** Build the mail.mail email_from value (form.py:255-256). */
export function buildMailMailEmailFrom(company: CompanyInfo): string {
  return MAIL_MAIL_EMAIL_FROM_TEMPLATE.replace('%(company)s', company.name).replace(
    '%(email)s',
    company.email,
  );
}

export interface MailMailValuesPlan {
  /** reply_to gets the submitted email_from, possibly null (form.py:257). */
  replyTo: unknown;
  emailFrom: string;
}

/** Values insert_record overrides for mail.mail (form.py:255-257). */
export function planMailMailValues(
  values: Readonly<Record<string, unknown>>,
  company: CompanyInfo,
): MailMailValuesPlan {
  return {
    replyTo: values.email_from ?? null,
    emailFrom: buildMailMailEmailFrom(company),
  };
}

/** nl2br (odoo/addons/base/models/ir_qweb_fields.py:22-27). */
export function nl2br(value: string | null | undefined): string {
  return htmlEscape(value ?? '').replaceAll('\n', '<br>\n');
}

/** nl2br_enclose (ir_qweb_fields.py:29-37). */
export function nl2brEnclose(value: string, enclosureTag = 'div'): string {
  return '<' + enclosureTag + '>' + nl2br(value) + '</' + enclosureTag + '>';
}

export interface CustomContentInput {
  /** Existing value of the configured default field. */
  defaultFieldData?: string | null;
  /** The extracted custom text. */
  custom?: string | null;
  /** The extracted metadata. */
  meta?: string | null;
  modelName: string;
  /** Translation overrides; the English source strings are the defaults. */
  otherInformationLabel?: string;
  websiteMessageLabel?: string;
  metadataLabel?: string;
}

/** The custom_content assembly of insert_record (form.py:265-279). */
export function buildCustomContent(input: CustomContentInput): string {
  const customLabel =
    input.modelName === 'mail.mail'
      ? (input.websiteMessageLabel ?? WEBSITE_MESSAGE_LABEL)
      : (input.otherInformationLabel ?? OTHER_INFORMATION_LABEL);
  return (
    (input.defaultFieldData ? input.defaultFieldData + '\n\n' : '') +
    (input.custom ? customLabel + input.custom + '\n\n' : '') +
    (input.meta ? (input.metadataLabel ?? METADATA_LABEL) + '\n________\n\n' + input.meta : '')
  );
}

export interface DefaultFieldRef {
  name?: string | null;
  ttype?: string | null;
}

export type CustomContentPlan =
  | { target: 'field'; fieldName: string; value: string; lineBreaks: boolean }
  | { target: 'messageLog'; body: string; messageType: 'comment' }
  | null;

export interface CustomContentPlanInput {
  /** model_sudo.website_form_default_field_id. */
  defaultField?: DefaultFieldRef | null;
  modelName: string;
  customContent: string;
  /** Whether the record has _message_log. */
  hasMessageLog: boolean;
}

/**
 * Where insert_record puts the custom content (form.py:277-284): a configured
 * default field wins (HTML fields and mail.mail get line breaks), else a
 * message log, else nowhere.
 */
export function planCustomContentWrite(input: CustomContentPlanInput): CustomContentPlan {
  const fieldName = input.defaultField?.name;
  if (fieldName) {
    return {
      target: 'field',
      fieldName,
      value: input.customContent,
      lineBreaks: input.defaultField?.ttype === 'html' || input.modelName === 'mail.mail',
    };
  }
  if (input.hasMessageLog) {
    return {
      target: 'messageLog',
      body: nl2brEnclose(input.customContent, 'p'),
      messageType: 'comment',
    };
  }
  return null;
}

export interface AttachmentFile {
  /** Input name, possibly indexed ("attachment_ids[0][0]"). */
  fieldName: string;
  filename: string;
  bytes: Uint8Array;
  /** Id of the ir.attachment the caller already created for this file. */
  attachmentId: bigint;
}

export interface AttachmentValues {
  name: string;
  raw: Uint8Array;
  resModel: string;
  resId: bigint;
}

export type AttachmentFieldWrite =
  | { fieldName: string; value: [[4, bigint]] }
  | { fieldName: string; value: bigint };

export interface AttachmentPlan {
  /** ir.attachment create values, one per file (form.py:295-300). */
  attachmentValues: AttachmentValues[];
  /** Writes on the destination record for files matching a writable field. */
  fieldWrites: AttachmentFieldWrite[];
  /** Files that matched no field. */
  orphanAttachmentIds: bigint[];
  /** mail.message plan for orphans of a non-mail.mail record (form.py:309-317). */
  messageLog: {
    attachmentIds: [[6, 0, bigint[]]];
    body: string;
    messageType: 'comment';
  } | null;
  /** mail.mail orphans go to attachment_ids (form.py:318-322). */
  mailMailAttachmentCommands: Array<[4, bigint]>;
}

export interface AttachmentPlanInput {
  files: readonly AttachmentFile[];
  /** model_sudo.with_user(SUPERUSER_ID)._get_form_writable_fields(). */
  authorizedFields: FieldsGet;
  modelName: string;
  recordId: bigint;
  hasMessageLog: boolean;
}

/**
 * insert_attachment (form.py:286-323): a file on a writable field links to the
 * record (a many2one takes the id, otherwise a (4, id) command); other files
 * stay orphan and are linked through a message or, for mail.mail, through
 * attachment_ids.
 */
export function planAttachments(input: AttachmentPlanInput): AttachmentPlan {
  const attachmentValues: AttachmentValues[] = [];
  const fieldWrites: AttachmentFieldWrite[] = [];
  const orphanAttachmentIds: bigint[] = [];

  for (const file of input.files) {
    const field = input.authorizedFields[file.fieldName];
    attachmentValues.push({
      name: file.filename,
      raw: file.bytes,
      resModel: input.modelName,
      resId: input.recordId,
    });
    if (field) {
      if (field.type === 'many2one') {
        fieldWrites.push({ fieldName: file.fieldName, value: file.attachmentId });
      } else {
        fieldWrites.push({ fieldName: file.fieldName, value: [[4, file.attachmentId]] });
      }
    } else {
      orphanAttachmentIds.push(file.attachmentId);
    }
  }

  let messageLog: AttachmentPlan['messageLog'] = null;
  if (input.modelName !== 'mail.mail' && input.hasMessageLog && orphanAttachmentIds.length > 0) {
    messageLog = {
      attachmentIds: [[6, 0, orphanAttachmentIds]],
      body: '<p>Attached files: </p>',
      messageType: 'comment',
    };
  }
  const mailMailAttachmentCommands: Array<[4, bigint]> =
    input.modelName === 'mail.mail' ? orphanAttachmentIds.map((id): [4, bigint] => [4, id]) : [];

  return {
    attachmentValues,
    fieldWrites,
    orphanAttachmentIds,
    messageLog,
    mailMailAttachmentCommands,
  };
}
