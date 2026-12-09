// Pure assembly decisions of Odoo 20 mail.template rendering.
// Source: odoo-old/addons/mail/models/mail_template.py and
// odoo-old/addons/mail/models/mail_render_mixin.py (pinned 67611077d3ee):
//   _generate_template                mail_template.py:588-676
//   _render_lang                      mail_render_mixin.py:755-779
//   _classify_per_lang                mail_render_mixin.py:781-804
//   _render_template                  mail_render_mixin.py:691-753
//   _render_field                     mail_render_mixin.py:806-884
// The rendering engines themselves stay in the caller; see
// docs/diff/mail-template.md.

const TEMPLATE_SPECIFIC_FIELDS: ReadonlySet<string> = new Set([
  'attachment_ids',
  'email_cc',
  'email_to',
  'partner_to',
  'partner_cc',
  'report_template_ids',
  'scheduled_date',
  'auto_delete',
  'email_layout_xmlid',
  'mail_server_id',
  'model',
  'res_id',
]);

const RECIPIENT_FIELDS = ['email_cc', 'email_to', 'partner_to', 'partner_cc'] as const;
const STATIC_FIELDS = [
  'auto_delete',
  'email_layout_xmlid',
  'mail_server_id',
  'model',
  'res_id',
] as const;

export interface TemplateRenderPlan {
  /** Fields rendered by `_render_field`, deduplicated in input order. */
  readonly renderedFields: readonly string[];
  readonly renderRecipients: boolean;
  readonly renderScheduledDate: boolean;
  readonly renderAttachments: boolean;
  /** The subset of the input that `_generate_template_static_values` writes, in its fixed order. */
  readonly staticFields: readonly string[];
}

/**
 * The dispatch part of `_generate_template` (mail_template.py:588-676): which
 * requested fields are rendered generically, which go to the recipient,
 * scheduled-date and attachment generators, and which static fields are
 * copied. Odoo iterates a set for the generic fields; the port keeps the input
 * order, which does not matter because each field writes its own key.
 */
export function planTemplateRender(renderFields: readonly string[]): TemplateRenderPlan {
  const fields = new Set(renderFields);
  return {
    renderedFields: [...fields].filter((field) => !TEMPLATE_SPECIFIC_FIELDS.has(field)),
    renderRecipients: RECIPIENT_FIELDS.some((field) => fields.has(field)),
    renderScheduledDate: fields.has('scheduled_date'),
    renderAttachments: fields.has('attachment_ids') || fields.has('report_template_ids'),
    staticFields: STATIC_FIELDS.filter((field) => fields.has(field)),
  };
}

/**
 * `_classify_per_lang` (mail_render_mixin.py:781-804) given `_render_lang`'s
 * result (:755-779): a preview lang puts every id under it; otherwise ids are
 * grouped by their record language, keeping the input order. A falsy lang
 * (empty partner lang) groups under the empty string; Odoo keeps False and ''
 * as distinct dict keys but renders both without a lang context.
 */
export function classifyTemplatePerLang(
  resIds: readonly (bigint | null)[],
  langByResId: ReadonlyMap<bigint, string | null | undefined>,
  previewLang?: string | null,
): Map<string, (bigint | null)[]> {
  const grouped = new Map<string, (bigint | null)[]>();
  if (previewLang) {
    grouped.set(previewLang, [...resIds]);
    return grouped;
  }
  for (const resId of resIds) {
    const lang = (resId ? langByResId.get(resId) : null) ?? '';
    const ids = grouped.get(lang) ?? [];
    ids.push(resId);
    grouped.set(lang, ids);
  }
  return grouped;
}

export interface TemplateFieldConfig {
  /** Field attribute `render_engine`; only body_html declares one (qweb). */
  readonly renderEngine?: string | null;
  /** Field attribute `render_options`; body_html declares post_process. */
  readonly renderOptions?: Readonly<Record<string, unknown>> | null;
}

export interface ResolvedFieldRendering {
  readonly engine: string;
  readonly options: Readonly<Record<string, unknown>>;
}

/**
 * The engine and options part of `_render_field` (mail_render_mixin.py:865-871):
 * a field render_engine wins over the requested engine, and field
 * render_options are overridden by the requested options. A field with no
 * config (subject is a plain Char) keeps the requested engine, inline_template
 * by default.
 */
export function resolveFieldRendering(
  fieldConfig: TemplateFieldConfig | null | undefined,
  requestedEngine = 'inline_template',
  options?: Readonly<Record<string, unknown>> | null,
): ResolvedFieldRendering {
  return {
    engine: fieldConfig?.renderEngine || requestedEngine,
    options: { ...(fieldConfig?.renderOptions ?? {}), ...(options ?? {}) },
  };
}

export const TEMPLATE_RENDER_ENGINES = ['inline_template', 'qweb', 'qweb_view'] as const;
export type TemplateRenderEngine = (typeof TEMPLATE_RENDER_ENGINES)[number];
export const TEMPLATE_RENDER_OPTIONS = ['post_process', 'preserve_comments'] as const;

export type TemplateRenderValidation =
  | {
      readonly valid: true;
      readonly engine: TemplateRenderEngine;
      readonly options: Readonly<Record<string, unknown>>;
    }
  | { readonly valid: false; readonly message: string };

/**
 * The engine and options checks of `_render_template`
 * (mail_render_mixin.py:726-738) with `_render_template_get_valid_options`
 * (:687-689). The source also checks that res_ids is a list; that is the
 * TypeScript parameter type here.
 */
export function validateTemplateRender(
  engine: string,
  options?: Readonly<Record<string, unknown>> | null,
): TemplateRenderValidation {
  if (!(TEMPLATE_RENDER_ENGINES as readonly string[]).includes(engine)) {
    return {
      valid: false,
      message: `Template rendering supports only inline_template, qweb, or qweb_view (view or raw); received ${engine} instead.`,
    };
  }
  const givenOptions = options ?? {};
  const unsupported = Object.keys(givenOptions).filter(
    (name) => !(TEMPLATE_RENDER_OPTIONS as readonly string[]).includes(name),
  );
  if (unsupported.length > 0) {
    // Odoo joins a Python set, whose order is arbitrary; sorted for determinism.
    return {
      valid: false,
      message: `Those values are not supported as options when rendering: ${unsupported.sort().join(', ')}`,
    };
  }
  return { valid: true, engine: engine as TemplateRenderEngine, options: { ...givenOptions } };
}
