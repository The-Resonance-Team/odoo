// Pure ports of the Odoo 20 sms.template decisions.
// Source: odoo-old/addons/sms/models/sms_template.py (pinned 67611077d3ee):
//   _unrestricted_rendering :12
//   default_get            :14-19
//   _compute_render_model  :34-37
// and odoo-old/addons/mail/models/mail_render_mixin.py:
//   _is_restricted                                    :292-298
//   _has_unsafe_expression_template_inline_template   :323-329
//   _check_access_right_dynamic_template               :331-337
// Recordsets, ir.model lookups, writes and DML stay in the caller.

import { hasUnsafeInlineTemplateExpression } from '@odoo/addon-mail';

/**
 * _unrestricted_rendering (:12): unlike other render mixin users, sms.template
 * renders without the mail template editor restriction.
 */
export const SMS_TEMPLATE_UNRESTRICTED_RENDERING = true;

export interface RenderingRestrictionValues {
  /** The record's _unrestricted_rendering flag. */
  readonly unrestrictedRendering: boolean;
  /** context bypass_restricted_rendering is BYPASS_RESTRICTED_RENDERING. */
  readonly bypassRestrictedRendering: boolean;
  readonly isAdmin: boolean;
  readonly hasTemplateEditorGroup: boolean;
}

/**
 * _is_restricted (mail_render_mixin.py:292-298): rendering is restricted
 * unless the model renders unrestricted, the context bypass was given, or the
 * user is an admin or a mail template editor.
 */
export function isRenderingRestricted(values: RenderingRestrictionValues): boolean {
  return (
    !values.unrestrictedRendering &&
    !values.bypassRestrictedRendering &&
    !values.isAdmin &&
    !values.hasTemplateEditorGroup
  );
}

/**
 * The sms.template case of _is_restricted: _unrestricted_rendering is always
 * true (:12), so an SMS template is never restricted, whoever renders it.
 */
export function isSmsTemplateRenderingRestricted(
  values: Omit<RenderingRestrictionValues, 'unrestrictedRendering'>,
): boolean {
  return isRenderingRestricted({
    ...values,
    unrestrictedRendering: SMS_TEMPLATE_UNRESTRICTED_RENDERING,
  });
}

/**
 * default_get (:14-19): when model_id was requested and is empty while model
 * is set, model_id is resolved from the model name. The ir.model lookup is the
 * caller's map, and an unknown model resolves to null like Odoo's empty
 * recordset id. Unlike mail.template's default_get, the resolution is guarded
 * by the requested field names, not by the values.
 */
export function applySmsTemplateDefaultGet(
  values: Readonly<Record<string, unknown>>,
  requestedFields: readonly string[],
  modelIdByModel: ReadonlyMap<string, bigint>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...values };
  const model = result.model;
  if (
    requestedFields.includes('model_id') &&
    !result.model_id &&
    typeof model === 'string' &&
    model
  ) {
    result.model_id = modelIdByModel.get(model) ?? null;
  }
  return result;
}

export interface SmsTemplateModelRecord {
  readonly id: bigint;
  /** sms.template.model, the related model_id.model. */
  readonly model?: string | null;
}

/**
 * _compute_render_model (:34-37): render_model is the template's model, empty
 * when there is none.
 */
export function computeSmsTemplateRenderModel(
  templates: readonly SmsTemplateModelRecord[],
): Map<bigint, string | null> {
  return new Map(templates.map((template) => [template.id, template.model || null]));
}

/**
 * _has_unsafe_expression_template_inline_template (mail_render_mixin.py:323-329)
 * for the sms.template body (:21-27, an inline_template Char): a non-empty
 * expression the model does not allow makes the body unsafe. Only the body is
 * checked here; Odoo loops over every field of the template.
 */
export function hasUnsafeSmsTemplateBody(
  body: string | null | undefined,
  model: string | null | undefined,
  isExpressionAllowed: (expression: string, model: string) => boolean,
): boolean {
  return hasUnsafeInlineTemplateExpression(body, model, isExpressionAllowed);
}

export interface SmsTemplateAccessValues {
  readonly su: boolean;
  readonly hasTemplateEditorGroup: boolean;
  readonly hasUnsafeExpression: boolean;
  /** The resolved mail.group_mail_template_editor name, for the message. */
  readonly groupName: string;
}

/**
 * _check_access_right_dynamic_template (mail_render_mixin.py:331-337): a
 * non-superuser outside the template editor group may not edit a template with
 * unsafe expressions. Returns the English AccessError message, or null when
 * the edit is allowed. The raise and the translation stay in the caller.
 */
export function checkSmsTemplateAccessRight(values: SmsTemplateAccessValues): string | null {
  if (!values.su && !values.hasTemplateEditorGroup && values.hasUnsafeExpression) {
    return `Only members of ${values.groupName} group are allowed to edit templates containing sensible placeholders`;
  }
  return null;
}
