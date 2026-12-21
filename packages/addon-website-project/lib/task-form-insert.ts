// Pure port of the website_project WebsiteForm.insert_record override.
// Source: odoo-old/addons/website_project/controllers/main.py:12-46
// The visitor lookup (ir.http._get_visitor_from_request), the ORM create, the
// field assignment and _message_log are the caller's; this returns the values
// and the write plan instead.

import type { MarkupPart, MarkupValue } from './markup';
import { concatMarkup, nl2brEnclose, nl2brMarkup } from './markup';

/** The translated labels the override uses (English source strings). */
export const OTHER_INFORMATION_LABEL = 'Other Information';
export const METADATA_LABEL = 'Metadata';
export const EMAIL_FIELD_LABEL = 'Email';

export interface TaskInsertValuesInput {
  /** `model_sudo.model`. */
  readonly modelName: string;
  /** The extracted record values passed to insert_record. */
  readonly values: Readonly<Record<string, unknown>>;
  /** `visitor.partner_id.id` from the request visitor, or null. */
  readonly visitorPartnerId: bigint | null;
}

/**
 * The project.task branch of insert_record (main.py:14-21): a visitor partner
 * overwrites partner_id, then user_ids and partner_id default to False (the
 * web editor would otherwise fill user_ids with the Odoo bot). Other models
 * keep their values. The input is not mutated.
 */
export function applyTaskInsertDefaults(input: TaskInsertValuesInput): Record<string, unknown> {
  const values: Record<string, unknown> = { ...input.values };
  if (input.modelName !== 'project.task') return values;
  if (input.visitorPartnerId !== null) values.partner_id = input.visitorPartnerId;
  if (!('user_ids' in values)) values.user_ids = false;
  if (!('partner_id' in values)) values.partner_id = false;
  return values;
}

/** The configured `ir.model.website_form_default_field_id` values. */
export interface DefaultFieldRef {
  readonly name: string;
  readonly ttype: string | null;
}

export interface TaskCustomContentInput {
  readonly defaultField: DefaultFieldRef | null;
  /** `values[default_field.name]`, '' when absent. */
  readonly defaultFieldData: unknown;
  /**
   * `html2plaintext(default_field_data)`. The conversion is not ported
   * (odoo/tools/mail.py:617); the caller supplies its result.
   */
  readonly defaultFieldPlainText: string;
  /** The extracted custom text. */
  readonly custom: string;
  /** The extracted metadata, if the website form metadata option is on. */
  readonly meta?: string | null;
}

/** Python `str.capitalize()`: first character upper, the rest lower. */
function pythonCapitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

/**
 * The custom_content assembly of insert_record (main.py:27-36): the default
 * field content, the "Other Information" title with the custom text (the
 * email_from label renamed to Email) and the metadata. The default field's
 * h4 title is only added when it is not description. The value is Markup, so
 * the custom and metadata parts are escaped while the labels are trusted.
 */
export function buildTaskCustomContent(input: TaskCustomContentInput): MarkupValue {
  const custom = input.custom.replaceAll('email_from', EMAIL_FIELD_LABEL);
  const customLabel = nl2brEnclose(OTHER_INFORMATION_LABEL, 'h4');
  const defaultFieldName = input.defaultField?.name ?? '';
  const defaultFieldData = input.defaultFieldData ?? '';
  let defaultFieldContent = nl2brEnclose(input.defaultFieldPlainText, 'p');
  if (defaultFieldName && defaultFieldName !== 'description') {
    defaultFieldContent =
      nl2brEnclose(pythonCapitalize(defaultFieldName), 'h4') + defaultFieldContent;
  }

  const parts: MarkupPart[] = [];
  if (defaultFieldData) parts.push({ text: defaultFieldContent, trusted: true });
  if (custom) {
    parts.push({ text: customLabel, trusted: true }, { text: custom, trusted: false });
  }
  const meta = input.meta ?? '';
  if (meta) parts.push({ text: METADATA_LABEL + meta, trusted: false });
  return concatMarkup(parts);
}

export interface TaskCustomContentWritePlan {
  readonly fieldName: string;
  readonly fieldType: string | null;
  /** The final value written on the default field. */
  readonly content: string;
  /** The mail.message log that follows the write (mail is out of scope). */
  readonly messageLog: { readonly body: string; readonly messageType: 'comment' };
}

/**
 * Where insert_record puts the content (main.py:38-45): an HTML default field
 * gets nl2br applied first, the field is written and the same content is
 * logged as a comment. Without a default field nothing is written or logged.
 */
export function planTaskCustomContentWrite(
  input: TaskCustomContentInput,
): TaskCustomContentWritePlan | null {
  const fieldName = input.defaultField?.name ?? '';
  if (!fieldName) return null;
  const built = buildTaskCustomContent(input);
  const content = input.defaultField?.ttype === 'html' ? nl2brMarkup(built) : built.text;
  return {
    fieldName,
    fieldType: input.defaultField?.ttype ?? null,
    content,
    messageLog: { body: content, messageType: 'comment' },
  };
}
