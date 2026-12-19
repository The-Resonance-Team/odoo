// Pure port of the website form input filters.
// Source: odoo-old/addons/website/controllers/form.py:100-149 (the filter
// methods and _input_filters), with plaintext2html from
// odoo-old/odoo/tools/mail.py:700-736 and html_keep_url :548-558.

/** A file part of a submitted form; the HTTP upload object is the caller's. */
export interface UploadedFile {
  readonly filename: string;
  readonly bytes: Uint8Array;
}

/** Raised where Odoo's int()/float() raise ValueError; extraction catches it. */
export class FormValueError extends Error {}

/** Python int() for the strings a form submits. */
export function intValue(input: string): number {
  const trimmed = input.trim();
  if (!/^[+-]?\d(?:_?\d)*$/.test(trimmed)) {
    throw new FormValueError('invalid literal for int(): ' + JSON.stringify(input));
  }
  return Number(trimmed.replaceAll('_', ''));
}

/** Python float() for the strings a form submits. */
export function floatValue(input: string): number {
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();
  if (/^[+-]?inf(inity)?$/.test(lower)) {
    return lower.startsWith('-') ? -Infinity : Infinity;
  }
  if (/^[+-]?nan$/.test(lower)) {
    return NaN;
  }
  const pattern = /^[+-]?(?:(?:\d(?:_?\d)*)?(?:\.(?:\d(?:_?\d)*)?)?)(?:[eE][+-]?\d(?:_?\d)*)?$/;
  if (!trimmed || !/\d/.test(trimmed) || !pattern.test(trimmed)) {
    throw new FormValueError('could not convert string to float: ' + JSON.stringify(input));
  }
  return Number(trimmed.replaceAll('_', ''));
}

/** identity (form.py:100-101), also used for char, text, date, datetime and selection. */
export function identityFilter(_label: string, input: string): string {
  return input;
}

/** integer (form.py:103-104). */
export function integerFilter(_label: string, input: string): number {
  return intValue(input);
}

/** floating and monetary (form.py:106-107, :143). */
export function floatFilter(_label: string, input: string): number {
  return floatValue(input);
}

/** boolean (form.py:112-113): Python bool() of a non-empty string, so '0' is true. */
export function booleanFilter(_label: string, input: string): boolean {
  return input.length > 0;
}

/** html (form.py:109-110) through plaintext2html. */
export function htmlFilter(_label: string, input: string): string {
  return plaintextToHtml(input);
}

/** binary (form.py:115-116): base64 of the uploaded bytes. */
export function binaryFilter(_label: string, input: UploadedFile): string {
  return Buffer.from(input.bytes).toString('base64');
}

/** one2many (form.py:118-119): comma-separated ids, each through int(). */
export function one2manyFilter(_label: string, input: string): number[] {
  return input.split(',').map((item) => intValue(item));
}

/** One x2many command: the leading numbers then the id list. */
export type Many2manyCommand = [...command: number[], ids: number[]];

/** many2many (form.py:121-122): one x2many command, (6, 0) by default. */
export function many2manyFilter(
  label: string,
  input: string,
  command: readonly number[] = [6, 0],
): Many2manyCommand[] {
  const ids = one2manyFilter(label, input);
  const x2manyCommand: Many2manyCommand = [...command, ids];
  return [x2manyCommand];
}

/** tags (form.py:124-129): split on unescaped commas, then unescape. */
export function tagsFilter(_label: string, input: string): string[] {
  return input.split(/(?<!\\),/).map((tag) => tag.replaceAll('\\,', ',').replaceAll('\\/', '\\'));
}

/** markupsafe-style HTML escaping used by plaintext2html and nl2br. */
export function htmlEscape(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('>', '&gt;')
    .replaceAll('<', '&lt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

/** plaintext2html (odoo/tools/mail.py:700-736) with its default arguments. */
export function plaintextToHtml(input: string): string {
  let text = htmlEscape(input);
  text = text.replace(/\r\n|\r|\n/g, '<br/>');
  text = htmlKeepUrl(text);
  let final = '<p>';
  let index = 0;
  const brTags = /(([<]\s*[bB][rR]\s*\/?[>]\s*){2,})/g;
  for (const match of text.matchAll(brTags)) {
    const start = match.index ?? 0;
    final += text.slice(index, start) + '</p><p>';
    index = start + match[0].length;
  }
  final += text.slice(index) + '</p>';
  return final;
}

/** html_keep_url (odoo/tools/mail.py:548-558) with create_link (:613-614). */
export function htmlKeepUrl(text: string): string {
  const linkTags =
    /(?<!["'])((ftp|http|https):\/\/(\w+:?\w*@)?([^\s<"']+)(:[0-9]+)?(\/|\/([^\s<"']))?)(?![^\s<"']*["']|[^\s<"']*<\/a>)/g;
  let index = 0;
  let final = '';
  for (const match of text.matchAll(linkTags)) {
    const start = match.index ?? 0;
    final += text.slice(index, start);
    final +=
      '<a href="' + match[0] + '" target="_blank" rel="noreferrer noopener">' + match[0] + '</a>';
    index = start + match[0].length;
  }
  final += text.slice(index);
  return final;
}

/** _input_filters (form.py:131-149), keyed by the ir.model.fields type. */
export type InputFilter = (label: string, input: never) => unknown;

export const INPUT_FILTERS: Readonly<Record<string, InputFilter>> = {
  char: identityFilter as InputFilter,
  text: identityFilter as InputFilter,
  html: htmlFilter as InputFilter,
  date: identityFilter as InputFilter,
  datetime: identityFilter as InputFilter,
  many2one: integerFilter as InputFilter,
  one2many: one2manyFilter as InputFilter,
  many2many: many2manyFilter as InputFilter,
  selection: identityFilter as InputFilter,
  boolean: booleanFilter as InputFilter,
  integer: integerFilter as InputFilter,
  float: floatFilter as InputFilter,
  binary: binaryFilter as InputFilter,
  monetary: floatFilter as InputFilter,
  tags: tagsFilter as InputFilter,
};
