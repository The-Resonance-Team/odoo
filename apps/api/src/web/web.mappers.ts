import type { OrmRecord } from './web.types';

import { matchesInvoiceIds } from './web.sale-invoice-links';
import { matchesLineInvoices } from './web.sale-line-invoice-links';

export function splitXmlid(
  xmlid: string,
): { readonly module: string; readonly name: string } | null {
  const dot = xmlid.indexOf('.');
  if (dot <= 0 || dot === xmlid.length - 1) return null;
  return { module: xmlid.slice(0, dot), name: xmlid.slice(dot + 1) };
}

/** Odoo ids arrive as numbers, strings or bigints. */
export function toId(value: unknown): bigint | null {
  if (typeof value === 'bigint' && value > 0n) return value;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return BigInt(value);
  if (typeof value === 'string' && /^\d+$/.test(value) && value !== '0') return BigInt(value);
  return null;
}

/** Odoo strings fields hold Python literals; JSON works when the stored value is JSON. */
export function parseExpression(value: string | null): unknown {
  if (value === null || value === '') return false;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

/** A malformed or unsupported Odoo domain term: the caller turns this into an HTTP error. */
export class UnsupportedDomainError extends Error {
  readonly code = 'unsupported_domain';

  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedDomainError';
  }
}

/**
 * Odoo stores Reference fields as 'model,id'. The rewrite keeps that string in
 * Menu.actionReference; the webclient only needs the action id.
 */
export function parseActionReference(
  reference: string | null,
): { readonly model: string; readonly id: bigint } | null {
  if (reference === null || reference === '') return null;
  const comma = reference.lastIndexOf(',');
  if (comma <= 0 || comma === reference.length - 1) return null;
  const id = reference.slice(comma + 1);
  if (!/^\d+$/.test(id)) return null;
  return { model: reference.slice(0, comma), id: BigInt(id) };
}

/** Odoo ids arrive as numbers, strings or bigints; keep only positive integers. */
export function toIdList(value: unknown): bigint[] {
  if (!Array.isArray(value)) return [];
  const ids: bigint[] = [];
  for (const item of value) {
    if (typeof item === 'bigint' && item > 0n) ids.push(item);
    else if (typeof item === 'number' && Number.isSafeInteger(item) && item > 0)
      ids.push(BigInt(item));
    else if (typeof item === 'string' && /^\d+$/.test(item) && item !== '0') ids.push(BigInt(item));
  }
  return ids;
}

/** The fields argument of read/search_read: undefined means every field. */
export function toFieldList(value: unknown): string[] | undefined {
  if (value === undefined || value === null || value === false) return undefined;
  if (!Array.isArray(value)) throw new UnsupportedDomainError('fields must be a list');
  return value.filter((field): field is string => typeof field === 'string');
}

/** A many2one value compares by its id, like Odoo's SQL does. */
function comparable(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

function equalValue(left: unknown, right: unknown): boolean {
  const value = comparable(left);
  if (right === false || right === null)
    return value === false || value === null || value === undefined;
  if (typeof value === 'bigint' || typeof right === 'bigint')
    return String(value) === String(right);
  return value === right;
}

function likeValue(value: unknown, pattern: string, insensitive: boolean): boolean {
  const text = comparable(value);
  const source = text === null || text === undefined ? '' : String(text);
  const regex = new RegExp(
    '^' +
      pattern
        .split('')
        .map((character) => {
          if (character === '%') return '.*';
          if (character === '_') return '.';
          return character.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        })
        .join('') +
      '$',
    insensitive ? 'i' : '',
  );
  return regex.test(source);
}

function compareTerm(left: unknown, operator: unknown, right: unknown): boolean {
  if (typeof operator !== 'string')
    throw new UnsupportedDomainError('domain operator must be a string');
  switch (operator) {
    case '=':
    case '==':
      return equalValue(left, right);
    case '!=':
    case '<>':
      return !equalValue(left, right);
    case 'in':
      return Array.isArray(right) ? right.some((candidate) => equalValue(left, candidate)) : false;
    case 'not in':
      return Array.isArray(right) ? !right.some((candidate) => equalValue(left, candidate)) : true;
    case 'like':
      return likeValue(left, '%' + String(right) + '%', false);
    case 'not like':
      return !likeValue(left, '%' + String(right) + '%', false);
    case 'ilike':
      return likeValue(left, '%' + String(right) + '%', true);
    case 'not ilike':
      return !likeValue(left, '%' + String(right) + '%', true);
    case '=like':
    case '=ilike':
      return likeValue(left, String(right), operator === '=ilike');
    case '>':
    case '>=':
    case '<':
    case '<=': {
      const value = comparable(left) as number | string | null | undefined;
      const bound = right as number | string;
      if (value === null || value === undefined) return false;
      const order = value < bound ? -1 : value > bound ? 1 : 0;
      if (operator === '>') return order > 0;
      if (operator === '>=') return order >= 0;
      if (operator === '<') return order < 0;
      return order <= 0;
    }
    default:
      throw new UnsupportedDomainError('unsupported domain operator ' + operator);
  }
}

/**
 * Evaluate an Odoo domain (prefix notation with implicit '&' between terms)
 * against one projected record. Supports the comparison operators the
 * webclient's reference reads use; anything else fails loudly instead of
 * silently matching nothing.
 */
export function matchesDomain(record: OrmRecord, domain: unknown, model?: string): boolean {
  if (!Array.isArray(domain) || domain.length === 0) return true;
  const terms = domain as readonly unknown[];
  let index = 0;

  const compare = (field: string, operator: unknown, value: unknown) =>
    model === 'sale.order' && field === 'invoice_ids'
      ? matchesInvoiceIds(record[field], operator, value)
      : model === 'sale.order.line' && field === 'invoice_lines'
        ? matchesLineInvoices(record[field], operator, value)
        : compareTerm(record[field], operator, value);

  function parse(): boolean {
    const token = terms[index++];
    if (token === '&' || token === '|') {
      const left = parse();
      const right = parse();
      return token === '&' ? left && right : left || right;
    }
    if (token === '!') return !parse();
    // A term is a three-item list; the flat field/operator/value form is tolerated too.
    if (Array.isArray(token)) {
      const [field, operator, value] = token;
      if (typeof field !== 'string')
        throw new UnsupportedDomainError('domain field must be a string');
      return compare(field, operator, value);
    }
    if (typeof token !== 'string')
      throw new UnsupportedDomainError('domain field must be a string');
    return compare(token, terms[index++], terms[index++]);
  }

  let result = true;
  while (index < terms.length) result = parse() && result;
  return result;
}
