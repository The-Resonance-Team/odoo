// The record search of the mail plugin controller.
// Source: odoo-old/addons/mail_plugin/controllers/mail_plugin.py (pinned
// 67611077d3ee): search_records :80-98 and _search_records :100-133.

import { MAIL_PLUGIN_ALLOWED_MODELS } from './access';

/** Terms shorter than this are dropped (:94). */
export const SEARCH_MIN_TERM_LENGTH = 3;

/** The route's `limit=30` default (:81, :100). */
export const SEARCH_DEFAULT_LIMIT = 30;

export interface PartnerSearchLeaf {
  readonly field: 'email_normalized' | 'complete_name' | 'ref' | 'email';
  readonly operator: 'ilike' | '=';
  readonly value: string;
}

/** `Domain.FALSE` or the OR of one four-leaf group per searched term. */
export interface PartnerSearchDomain {
  readonly kind: 'false' | 'or';
  readonly groups: readonly (readonly PartnerSearchLeaf[])[];
}

export type PartnerSearchPlan =
  | {
      readonly kind: 'forbidden';
      readonly model: string;
      readonly allowedModels: readonly string[];
    }
  | { readonly kind: 'empty'; readonly records: readonly []; readonly count: 0 }
  | {
      readonly kind: 'search';
      readonly model: string;
      readonly domain: PartnerSearchDomain;
      readonly limit: number;
    };

/** `terms = [query] if isinstance(query, str) else query; len >= 3` (:90-94). */
export function normalizeSearchTerms(query: string | readonly string[]): string[] {
  const terms = typeof query === 'string' ? [query] : [...query];
  return terms.filter((term) => term.length >= SEARCH_MIN_TERM_LENGTH);
}

/**
 * `_search_records` domain loop (:113-124): alias emails are skipped, every
 * other term ORs `email_normalized ilike`, `complete_name ilike`, `ref =`
 * and `email ilike`. A false domain searches nothing.
 */
export function buildPartnerSearchDomain(
  terms: readonly string[],
  aliasEmails: readonly string[],
): PartnerSearchDomain {
  const groups: PartnerSearchLeaf[][] = [];
  for (const term of terms) {
    if (aliasEmails.includes(term)) {
      continue;
    }
    groups.push([
      { field: 'email_normalized', operator: 'ilike', value: term },
      { field: 'complete_name', operator: 'ilike', value: term },
      { field: 'ref', operator: '=', value: term },
      { field: 'email', operator: 'ilike', value: term },
    ]);
  }
  return groups.length === 0 ? { kind: 'false', groups: [] } : { kind: 'or', groups };
}

export interface PartnerSearchInput {
  readonly model: string;
  readonly query: string | readonly string[];
  readonly limit?: number;
  /** `mail.alias.domain._find_aliases(terms)`. */
  readonly findAliases: (terms: readonly string[]) => readonly string[];
  readonly allowedModels?: readonly string[];
}

/**
 * `search_records(model, query, limit)` (:80-98) with the base
 * `_search_records` model guard (:110-111): the model must be in the read
 * whitelist and, for the base implementation, be res.partner. The actual
 * search, search_count and partner formatting are the caller's.
 */
export function planPartnerSearch(input: PartnerSearchInput): PartnerSearchPlan {
  const allowedModels = input.allowedModels ?? MAIL_PLUGIN_ALLOWED_MODELS;
  if (!allowedModels.includes(input.model)) {
    return { kind: 'forbidden', model: input.model, allowedModels };
  }
  if (input.model !== 'res.partner') {
    return { kind: 'forbidden', model: input.model, allowedModels };
  }
  const terms = normalizeSearchTerms(input.query);
  if (terms.length === 0) {
    return { kind: 'empty', records: [], count: 0 };
  }
  const aliasEmails = input.findAliases(terms);
  return {
    kind: 'search',
    model: input.model,
    domain: buildPartnerSearchDomain(terms, aliasEmails),
    limit: input.limit ?? SEARCH_DEFAULT_LIMIT,
  };
}
