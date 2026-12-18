// Pure ports of mail.template field defaults and checks.
// Source: odoo-old/addons/mail/models/mail_template.py (pinned 67611077d3ee):
//   default_get                    :25-29
//   field declarations             :41, :55-60, :69-72, :86-91, :97-100
//   _compute_has_dynamic_reports   :114-123
//   _onchange_model                :194-202
//   _check_abstract_models         :210-216
//   _get_dynamic_field_names       :245-258
//   _expression_is_default         :856-861
// Recordsets, ORM searches, translations and DML stay in the caller.

export interface MailTemplateDefaults {
  /** `active` (:41). */
  readonly active: boolean;
  /** `use_default_to` (:55-60). */
  readonly useDefaultTo: boolean;
  /** `auto_delete` (:97-100). */
  readonly autoDelete: boolean;
  /** `email_layout_force_header` (:86-88). */
  readonly emailLayoutForceHeader: boolean;
  /** `email_layout_force_footer` (:89-91). */
  readonly emailLayoutForceFooter: boolean;
  /** `body_html.render_engine` (:69-72). */
  readonly bodyHtmlRenderEngine: string;
  /** `body_html.render_options` (:69-72). */
  readonly bodyHtmlRenderOptions: Readonly<Record<string, boolean>>;
}

/**
 * The behavior-changing defaults declared on mail.template fields: active,
 * use_default_to and auto_delete are true, the layout force flags are false,
 * and body_html renders with QWeb and post-processing. Every other field
 * defaults to empty. `subject` declares no render engine, so the renderer's
 * inline_template default applies (mail-template-render.ts).
 */
export function computeMailTemplateDefaults(): MailTemplateDefaults {
  return {
    active: true,
    useDefaultTo: true,
    autoDelete: true,
    emailLayoutForceHeader: false,
    emailLayoutForceFooter: false,
    bodyHtmlRenderEngine: 'qweb',
    bodyHtmlRenderOptions: { post_process: true },
  };
}

/**
 * `default_get` (mail_template.py:25-29): a truthy `model` is popped and
 * resolved to `model_id`; an unknown model resolves to null (Odoo's empty
 * ir.model id is False). A falsy or absent model leaves the values untouched.
 */
export function applyDefaultGet(
  values: Readonly<Record<string, unknown>>,
  modelIdByModel: ReadonlyMap<string, bigint>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...values };
  const model = result.model;
  if (typeof model === 'string' && model) {
    delete result.model;
    result.model_id = modelIdByModel.get(model) ?? null;
  }
  return result;
}

/**
 * `_compute_has_dynamic_reports` (mail_template.py:114-123): a template has
 * dynamic reports when its model has at least one `ir.actions.report` row.
 * The grouped counts are the caller's read_group.
 */
export function computeHasDynamicReports(
  model: string | null | undefined,
  reportCountByModel: ReadonlyMap<string, number>,
): boolean {
  return model != null && reportCountByModel.has(model);
}

/** `_get_dynamic_field_names` (mail_template.py:245-258). */
export function getDynamicFieldNames(): ReadonlySet<string> {
  return new Set([
    'body_html',
    'email_cc',
    'email_from',
    'email_to',
    'lang',
    'partner_cc',
    'partner_to',
    'reply_to',
    'scheduled_date',
    'subject',
  ]);
}

/**
 * `_check_abstract_models` (mail_template.py:210-216): the first model of the
 * given names that is abstract is an error. Returns the English message the
 * source raises as ValidationError, or null when every model is concrete.
 */
export function checkAbstractModels(
  modelNames: readonly (string | null | undefined)[],
  abstractModels: ReadonlySet<string>,
): string | null {
  for (const model of modelNames) {
    if (model && abstractModels.has(model)) {
      return `You may not define a template on an abstract model: ${model}`;
    }
  }
  return null;
}

/**
 * `_onchange_model` (mail_template.py:194-202): when the template targets a
 * model that defines `_mail_template_default_values`, those values are written
 * onto the template, overriding existing ones. Odoo writes each value through
 * its field setter, so a default for a field the template does not define
 * raises KeyError; the field name set is the caller's registry and an unknown
 * field throws here. A falsy model means no defaults (the caller passes none).
 */
export function applyModelDefaults(
  values: Readonly<Record<string, unknown>>,
  templateFields: ReadonlySet<string>,
  modelDefaults?: Readonly<Record<string, unknown>> | null,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...values };
  for (const [name, value] of Object.entries(modelDefaults ?? {})) {
    if (!templateFields.has(name)) {
      throw new Error(`KeyError: ${name}`);
    }
    result[name] = value;
  }
  return result;
}

/**
 * `_expression_is_default` (mail_template.py:856-861): a source expression is
 * a model default when the target model defines
 * `_mail_template_default_values` and the value for this field equals the
 * source. Missing field or model is never a default. Values keep their Odoo
 * shape (false is not ''), a missing default entry is None (null), and
 * Python's cross-type equality (1 == True) is not modeled.
 */
export function isExpressionDefault(
  source: unknown,
  model: string | null | undefined,
  fname: string | null | undefined,
  modelDefaults?: Readonly<Record<string, unknown>> | null,
): boolean {
  if (!fname || !model) {
    return false;
  }
  const defaults = modelDefaults ?? {};
  const target = Object.hasOwn(defaults, fname) ? defaults[fname] : null;
  return source === target;
}
