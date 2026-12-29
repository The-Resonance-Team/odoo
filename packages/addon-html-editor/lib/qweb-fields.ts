// Pure ports of the QWeb field conversion helpers.
// Source: odoo-old/addons/html_editor/models/ir_qweb_fields.py
// (commit 67611077d3ee). Recordsets, rendering, translations, time zones
// and file/network access stay with the caller; these functions take and
// return plain values.

import {
  datetimeToUtc,
  formatIsoDate,
  formatIsoDatetime,
  parseDateWithFormat,
} from './date-format';

/** `IrQwebField.value_from_string`. */
export function valueFromString(value: string): string {
  return value;
}

/** `IrQwebField.from_html`: stripped text, or false when empty. */
export function textFieldValue(text: string): string | false {
  const value = text.trim();
  return value || false;
}

function replaceAll(value: string, search: string, replacement: string): string {
  if (!search) {
    return value;
  }
  return value.split(search).join(replacement);
}

/** `IrQwebFieldInteger.from_html`. */
export function parseIntegerValue(text: string, thousandsSep = ''): number {
  const value = replaceAll(text.trim(), thousandsSep, '');
  if (!/^[+-]?\d+$/.test(value)) {
    throw new Error(`Invalid integer value: ${text}`);
  }
  return Number.parseInt(value, 10);
}

/** `IrQwebFieldFloat.from_html`. */
export function parseFloatValue(text: string, thousandsSep = '', decimalPoint = '.'): number {
  let value = replaceAll(text.trim(), thousandsSep, '');
  value = replaceAll(value, decimalPoint, '.');
  const parsed = Number(value);
  if (value === '' || Number.isNaN(parsed)) {
    throw new Error(`Invalid float value: ${text}`);
  }
  return parsed;
}

/** `IrQwebFieldMonetary.from_html` (the caller finds the span). */
export function parseMonetaryValue(
  spanText: string,
  thousandsSep = '',
  decimalPoint = '.',
): number {
  return parseFloatValue(spanText, thousandsSep, decimalPoint);
}

/** `IrQwebFieldDuration.from_html`. */
export function parseDurationValue(text: string): number {
  const value = text.trim();
  if (value === '' || Number.isNaN(Number(value))) {
    throw new Error(`Invalid duration value: ${text}`);
  }
  return Number(value);
}

/** `IrQwebFieldDate.from_html`: returns an ISO date, or false when empty. */
export function parseDateValue(text: string, dateFormat: string): string | false {
  const value = text.trim();
  if (!value) {
    return false;
  }
  return formatIsoDate(parseDateWithFormat(value, dateFormat));
}

/**
 * `IrQwebFieldDatetime.from_html`: parses the user format and converts the
 * user time zone back to UTC. Returns an ISO datetime, or false when empty.
 */
export function parseDatetimeValue(
  text: string,
  dateFormat: string,
  timeFormat: string,
  timeZone?: string | null,
): string | false {
  const value = text.trim();
  if (!value) {
    return false;
  }
  const parts = parseDateWithFormat(value, `${dateFormat} ${timeFormat}`);
  return formatIsoDatetime(timeZone ? datetimeToUtc(parts, timeZone) : parts);
}

/** `IrQwebFieldSelection.from_html`: the key whose label matches. */
export function parseSelectionValue(
  text: string,
  selection: Iterable<readonly [string, string]>,
): string {
  const value = text.trim();
  for (const [key, label] of selection) {
    if (value === label) {
      return key;
    }
  }
  throw new Error(`No value found for label ${value}`);
}

/** `IrQwebFieldHtml.from_html`: leading text then every child's markup. */
export function htmlFieldContent(element: {
  text?: string | null;
  children: readonly { outerHtml: string }[];
}): string {
  const content: string[] = [];
  if (element.text) {
    content.push(element.text);
  }
  content.push(...element.children.map((child) => child.outerHtml));
  return content.join('\n');
}

/** The `data-oe-translation-state` decision of `IrQwebField.attributes`. */
export function translationState(
  lang: string,
  baseLang: string,
  baseValue: unknown,
  value: unknown,
): 'translated' | 'to_translate' {
  if (lang === baseLang) {
    return 'translated';
  }
  return baseValue !== value ? 'translated' : 'to_translate';
}

export interface HtmlFieldSanitizeOptions {
  sanitize: boolean;
  sanitizeOverridable: boolean;
  sanitizeAttributes: boolean;
  sanitizeForm: boolean;
}

/**
 * The `IrQwebFieldHtml.attributes` sanitize decision. `canBypassSanitize`
 * decides the group check, and `isSanitizeOverridable` the try/except around
 * `_check_sanitize_overridable` (false means it would raise UserError).
 */
export function htmlFieldSanitizeAttributes(
  field: HtmlFieldSanitizeOptions,
  canBypassSanitize: boolean,
  isSanitizeOverridable: () => boolean,
): Record<string, string | number> {
  const attrs: Record<string, string | number> = {};
  if (!field.sanitize) {
    return attrs;
  }
  if (field.sanitizeOverridable) {
    if (canBypassSanitize) {
      return attrs;
    }
    if (!isSanitizeOverridable()) {
      attrs['data-oe-sanitize-prevent-edition'] = 1;
      return attrs;
    }
  }
  attrs['data-oe-sanitize'] = field.sanitizeAttributes
    ? 'no_block'
    : field.sanitizeForm
      ? 1
      : 'allow_form';
  return attrs;
}

/**
 * The `IrQwebFieldMany2one.attributes` branding attributes.
 */
export function many2oneBrandingAttributes(
  many2one: { id: number; model: string } | null,
  comodelName: string,
  domain: unknown[] | string = [],
  nullText = false,
): Record<string, string | number> {
  const attrs: Record<string, string | number> = {};
  if (many2one) {
    attrs['data-oe-many2one-id'] = many2one.id;
    attrs['data-oe-many2one-model'] = many2one.model;
  }
  if (nullText) {
    attrs['data-oe-many2one-allowreset'] = 1;
    if (!many2one) {
      attrs['data-oe-many2one-model'] = comodelName;
    }
  }
  attrs['data-oe-many2one-domain'] = JSON.stringify(typeof domain === 'string' ? [] : domain);
  return attrs;
}

export type ImageUrlSource =
  | { kind: 'attachment'; model: string; id: string; field: string }
  | { kind: 'attachment-redirect'; model: string; id: string; field: string }
  | { kind: 'local'; module: string; rest: string }
  | { kind: 'remote'; url: string };

const LOCAL_URL_REGEX = /^\/([^\]]+)\/static\/(.+)$/;
const REDIRECT_URL_REGEX = /\/web\/image\/\d+-redirect\//;

/**
 * The `IrQwebFieldImage.from_html` URL decision: where the binary comes from.
 * Reading the attachment, opening local files and fetching remote URLs stay
 * with the caller.
 */
export function parseImageUrl(src: string): ImageUrlSource | false {
  if (!src) {
    return false;
  }
  const url = new URL(src, 'http://localhost');
  if (url.pathname.startsWith('/web/image')) {
    const fragments = url.pathname.split('/');
    const query = url.searchParams;
    const urlId = (fragments[3] ?? '').split('-')[0];
    let model: string;
    let id: string;
    let field: string;
    if (/^\d+$/.test(urlId)) {
      model = 'ir.attachment';
      id = urlId;
      field = 'raw';
    } else {
      model = query.get('model') ?? fragments[3];
      id = query.get('id') ?? fragments[4];
      field = query.get('field') ?? fragments[5];
    }
    return {
      kind: REDIRECT_URL_REGEX.test(url.pathname) ? 'attachment-redirect' : 'attachment',
      model,
      id,
      field,
    };
  }
  const localMatch = LOCAL_URL_REGEX.exec(url.pathname);
  if (localMatch) {
    return { kind: 'local', module: localMatch[1], rest: localMatch[2] };
  }
  return { kind: 'remote', url: src };
}
