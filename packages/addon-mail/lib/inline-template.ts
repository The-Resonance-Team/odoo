// Pure parts of Odoo 20 inline-template placeholders.
// Source: odoo-old/odoo/tools/rendering_tools.py and
// odoo-old/addons/mail/models/mail_render_mixin.py (pinned 67611077d3ee):
//   INLINE_TEMPLATE_REGEX       rendering_tools.py:13
//   parse_inline_template      rendering_tools.py:39-54
//   convert_inline_template_to_qweb  rendering_tools.py:56-64
//   render_res_ids             mail_render_mixin.py:46-58
//   _build_expression          mail_render_mixin.py:83-103
//   _has_unsafe_expression_template_inline_template  mail_render_mixin.py:323-329
//   _render_template_inline_template_regex          mail_render_mixin.py:639-657
// The safe_eval expression engine and QWeb stay in the caller; see
// docs/diff/mail-template.md.

import { isPyTruthy, pythonStr } from './python-value';

// INLINE_TEMPLATE_REGEX (rendering_tools.py:13).
const INLINE_TEMPLATE_REGEX = /\{\{(.+?)(\|\|\|\s*(.*?))?\}\}/g;

export interface InlineTemplateInstruction {
  /** Literal text before the placeholder. */
  readonly literal: string;
  /** The stripped expression inside `{{ }}`; empty for a literal-only group. */
  readonly expression: string;
  /** The text after `|||`, unstripped; empty when absent. */
  readonly defaultValue: string;
}

/**
 * `parse_inline_template` (rendering_tools.py:39-54): each
 * `{{ expression }}` / `{{ expression ||| default }}` becomes an instruction
 * with the literal text before it, and a non-empty trailing literal becomes a
 * final literal-only instruction. The expression is stripped; the default is
 * not.
 */
export function parseInlineTemplate(text: string): InlineTemplateInstruction[] {
  const instructions: InlineTemplateInstruction[] = [];
  let literalIndex = 0;
  for (const match of text.matchAll(INLINE_TEMPLATE_REGEX)) {
    const matchIndex = match.index ?? 0;
    instructions.push({
      literal: text.slice(literalIndex, matchIndex),
      expression: match[1].trim(),
      defaultValue: match[3] || '',
    });
    literalIndex = matchIndex + match[0].length;
  }
  const literal = text.slice(literalIndex);
  if (literal) {
    instructions.push({ literal, expression: '', defaultValue: '' });
  }
  return instructions;
}

const MARKUP_ESCAPE_REGEX = /[&<>'"]/g;
const MARKUP_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  "'": '&#39;',
  '"': '&#34;',
};

/** markupsafe.escape: the five characters Markup escapes. */
function escapeMarkup(text: string): string {
  return text.replace(MARKUP_ESCAPE_REGEX, (char) => MARKUP_ESCAPES[char] as string);
}

/**
 * `convert_inline_template_to_qweb` (rendering_tools.py:56-64): every
 * placeholder becomes `<t t-out="expression">default</t>` and every literal is
 * HTML-escaped the way markupsafe escapes the arguments of a Markup format and
 * join. The result is Markup in Odoo; a plain string is returned here.
 */
export function convertInlineTemplateToQWeb(template: string | null | undefined): string {
  return parseInlineTemplate(template ?? '')
    .map(({ literal, expression, defaultValue }) =>
      expression
        ? `${escapeMarkup(literal)}<t t-out="${escapeMarkup(expression)}">${escapeMarkup(defaultValue)}</t>`
        : escapeMarkup(literal),
    )
    .join('');
}

/** A record's field values, already read; relational fields are nested records. */
export interface TemplateRecord {
  readonly [field: string]: unknown;
}

export interface InlineTemplateRenderOptions {
  /**
   * `ir.qweb._is_expression_allowed(expression, model)` as a value (the
   * model's `mail_allowed_qweb_expressions`). When omitted, the caller has
   * already decided the expression is allowed.
   */
  readonly allowedExpressions?: ReadonlySet<string> | null;
}

/**
 * `_render_template_inline_template_regex` (mail_render_mixin.py:639-657) for
 * one record: append each literal, then for an expression check it is allowed,
 * resolve `expression.split('.')[1:]` as nested field reads from the record,
 * fall back to the default on a missing field or a falsy value, and append
 * `str(value)`.
 *
 * A field missing from the record behaves like Odoo's KeyError, and a further
 * read on an empty value also uses the default (Odoo raises TypeError there).
 * A final record value is formatted like a Python dict, not like Odoo's
 * recordset repr.
 */
export function renderInlineTemplateRegex(
  instructions: readonly InlineTemplateInstruction[],
  record: TemplateRecord,
  options: InlineTemplateRenderOptions = {},
): string {
  let rendered = '';
  for (const instruction of instructions) {
    rendered += instruction.literal;
    if (!instruction.expression) {
      continue;
    }
    if (options.allowedExpressions && !options.allowedExpressions.has(instruction.expression)) {
      throw new SyntaxError(`Invalid expression for the regex mode '${instruction.expression}'`);
    }
    const value = lookupExpression(record, instruction.expression);
    rendered += pythonStr(isPyTruthy(value) ? value : instruction.defaultValue);
  }
  return rendered;
}

function lookupExpression(record: TemplateRecord, expression: string): unknown {
  let value: unknown = record;
  for (const field of expression.split('.').slice(1)) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return undefined;
    }
    if (!Object.hasOwn(value, field)) {
      return undefined;
    }
    value = (value as Record<string, unknown>)[field];
  }
  return value;
}

/**
 * `render_res_ids` (mail_render_mixin.py:46-58) around the regex renderer:
 * truthy ids render in order, each id once (browse deduplicates); falsy ids
 * reuse the rendering of an empty record, stored under null (Odoo's False/0
 * dict key; a separate None key is folded in). Without falsy ids no empty
 * record is rendered.
 */
export function renderInlineTemplateForIds(
  instructions: readonly InlineTemplateInstruction[],
  resIds: readonly (bigint | null)[],
  records: ReadonlyMap<bigint, TemplateRecord>,
  options: InlineTemplateRenderOptions = {},
): Map<bigint | null, string> {
  const results = new Map<bigint | null, string>();
  const seen = new Set<bigint>();
  for (const resId of resIds) {
    if (!resId || seen.has(resId)) {
      continue;
    }
    seen.add(resId);
    results.set(resId, renderInlineTemplateRegex(instructions, records.get(resId) ?? {}, options));
  }
  if (!resIds.some((resId) => !resId)) {
    return results;
  }
  results.set(null, renderInlineTemplateRegex(instructions, {}, options));
  return results;
}

/**
 * `_build_expression` (mail_render_mixin.py:83-103): the placeholder assistant
 * expression `{{ object.field.sub_field ||| null_value }}`, dropping every
 * empty part and returning the empty string without a field.
 */
export function buildExpression(
  fieldName?: string | null,
  subFieldName?: string | null,
  nullValue?: string | null,
): string {
  if (!fieldName) {
    return '';
  }
  let expression = `{{ object.${fieldName}`;
  if (subFieldName) {
    expression += `.${subFieldName}`;
  }
  if (nullValue) {
    expression += ` ||| ${nullValue}`;
  }
  return `${expression} }}`;
}

/**
 * `_has_unsafe_expression_template_inline_template`
 * (mail_render_mixin.py:323-329): a non-empty expression the model does not
 * allow makes the template unsafe. Without a model every expression is unsafe
 * (`_is_expression_allowed` returns the falsy model, ir_qweb.py:54-55). Empty
 * text is safe.
 */
export function hasUnsafeInlineTemplateExpression(
  templateText: string | null | undefined,
  model: string | null | undefined,
  isExpressionAllowed: (expression: string, model: string) => boolean,
): boolean {
  if (!templateText) {
    return false;
  }
  return parseInlineTemplate(templateText).some(
    (instruction) =>
      instruction.expression !== '' &&
      !(model ? isExpressionAllowed(instruction.expression, model) : false),
  );
}
