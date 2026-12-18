// Pure port of the body extraction of mail.message._compute_linked_message_ids.
// Source: odoo-old/addons/mail/models/mail_message.py:334-360.
//
// The compute keeps the messages the user may read, extracts from each body
// the ids of anchors that redirect to another message, then searches the
// linked messages and access-filters them (ORM). Only the body extraction is
// pure and ported here; the search and the access filter stay with the caller.

import { isHtmlEmpty, unescapeHtml } from './html';

// XPath: //a[contains(@class, 'o_message_redirect') and
//                @data-oe-model='mail.message']/@data-oe-id
const REDIRECT_CLASS = 'o_message_redirect';
const MESSAGE_MODEL = 'mail.message';

/**
 * _compute_linked_message_ids (mail_message.py:336-348), the pure part: for a
 * non-HTML-empty body, the data-oe-id values of the a elements whose class
 * contains 'o_message_redirect' and whose data-oe-model is 'mail.message', in
 * document order, parsed with int() and skipping values int() rejects.
 */
export function extractLinkedMessageIds(body: string | null | undefined): number[] {
  if (isHtmlEmpty(body)) {
    return [];
  }
  const ids: number[] = [];
  for (const tag of startTags(body as string)) {
    if (tag.name !== 'a') {
      continue;
    }
    const className = tag.attributes.get('class');
    const model = tag.attributes.get('data-oe-model');
    const rawId = tag.attributes.get('data-oe-id');
    if (
      className === undefined ||
      !unescapeHtml(className).includes(REDIRECT_CLASS) ||
      model === undefined ||
      unescapeHtml(model) !== MESSAGE_MODEL ||
      rawId === undefined
    ) {
      continue;
    }
    const id = parsePythonInt(unescapeHtml(rawId));
    if (id !== null) {
      ids.push(id);
    }
  }
  return ids;
}

/**
 * int(text) with ValueError and TypeError suppressed: surrounding whitespace,
 * an optional sign and single underscores between digits. Unicode decimal
 * digits are not parsed; ids beyond 2**53 keep double precision (see
 * docs/diff/mail-message.md).
 */
function parsePythonInt(text: string): number | null {
  const trimmed = text.trim();
  if (!/^[+-]?\d(?:_?\d)*$/.test(trimmed)) {
    return null;
  }
  return Number(trimmed.replaceAll('_', ''));
}

interface StartTag {
  readonly name: string;
  readonly attributes: ReadonlyMap<string, string>;
}

// Elements whose content is raw text: an anchor written inside is not an
// element for the HTML parser.
const RAW_TEXT_TAGS = new Set(['script', 'style']);

/**
 * Yields the start tags of an HTML fragment in document order. It is a
 * scanner, not a full HTML parser: malformed markup, implied tags and the
 * HTML tree-building rules are not modeled (see docs/diff/mail-message.md).
 * Comments, declarations and end tags are skipped; attribute names are
 * lowercased and the first occurrence wins, as in the HTML parser.
 */
function* startTags(html: string): Generator<StartTag> {
  let index = 0;
  while (index < html.length) {
    const open = html.indexOf('<', index);
    if (open === -1) {
      return;
    }
    if (html.startsWith('<!--', open)) {
      const close = html.indexOf('-->', open + 4);
      index = close === -1 ? html.length : close + 3;
      continue;
    }
    let cursor = open + 1;
    if (cursor >= html.length) {
      return;
    }
    if (html[cursor] === '!' || html[cursor] === '?') {
      const close = html.indexOf('>', cursor);
      index = close === -1 ? html.length : close + 1;
      continue;
    }
    if (html[cursor] === '/') {
      const close = html.indexOf('>', cursor);
      index = close === -1 ? html.length : close + 1;
      continue;
    }
    const nameStart = cursor;
    while (cursor < html.length && !/[\s/>]/.test(html[cursor])) {
      cursor += 1;
    }
    if (cursor === nameStart) {
      index = open + 1;
      continue;
    }
    const name = html.slice(nameStart, cursor).toLowerCase();
    const parsed = parseAttributes(html, cursor);
    yield { name, attributes: parsed.attributes };
    index = parsed.end;
    if (RAW_TEXT_TAGS.has(name)) {
      index = rawTextEnd(html, name, index);
    }
  }
}

function parseAttributes(
  html: string,
  from: number,
): { attributes: Map<string, string>; end: number } {
  const attributes = new Map<string, string>();
  let cursor = from;
  while (cursor < html.length) {
    while (cursor < html.length && /\s/.test(html[cursor])) {
      cursor += 1;
    }
    if (cursor >= html.length) {
      break;
    }
    if (html[cursor] === '>') {
      cursor += 1;
      break;
    }
    if (html[cursor] === '/') {
      cursor += 1;
      continue;
    }
    const nameStart = cursor;
    while (cursor < html.length && !/[\s=>/]/.test(html[cursor])) {
      cursor += 1;
    }
    const name = html.slice(nameStart, cursor).toLowerCase();
    while (cursor < html.length && /\s/.test(html[cursor])) {
      cursor += 1;
    }
    let value = '';
    if (html[cursor] === '=') {
      cursor += 1;
      while (cursor < html.length && /\s/.test(html[cursor])) {
        cursor += 1;
      }
      const quote = html[cursor];
      if (quote === '"' || quote === "'") {
        cursor += 1;
        const valueStart = cursor;
        while (cursor < html.length && html[cursor] !== quote) {
          cursor += 1;
        }
        value = html.slice(valueStart, cursor);
        if (cursor < html.length) {
          cursor += 1;
        }
      } else {
        const valueStart = cursor;
        while (cursor < html.length && !/[\s>]/.test(html[cursor])) {
          cursor += 1;
        }
        value = html.slice(valueStart, cursor);
      }
    }
    if (name && !attributes.has(name)) {
      attributes.set(name, value);
    }
  }
  return { attributes, end: cursor };
}

function rawTextEnd(html: string, name: string, from: number): number {
  const match = new RegExp(`</${name}\\b`, 'i').exec(html.slice(from));
  if (match === null) {
    return html.length;
  }
  const close = from + match.index;
  const end = html.indexOf('>', close);
  return end === -1 ? html.length : end + 1;
}
