/**
 * Parsers for the formulas of the KR VAT reports.
 *
 * Odoo stores report formulas as strings and interprets them per engine:
 * - domain formulas are Python literals evaluated by the XML loader; this port
 *   parses Odoo's standard domain (field, operator, value) leaves.
 * - aggregation formulas are sums of line_code.expression_label terms
 *   (_get_aggregation_terms_details, account_report.py:972-995).
 * - tax_tags formulas name a tax tag, a leading '-' meaning a negative sign
 *   (formula.lstrip('-') in _get_tax_tags_domain, account_account_tag.py:87-95).
 * - external formulas are inputs; the subformula carries options such as
 *   'editable;rounding=0' (account_report.py:606-611).
 */
import type { KrMoveIssuanceType } from './issuance';

/** One leaf of an Odoo domain: (field, operator, value). */
export interface KrDomainFilter {
  readonly field: string;
  /** Odoo domain operator, e.g. '=', 'in'. */
  readonly operator: string;
  /** A string for a scalar value, an array for a tuple value. */
  readonly value: string | readonly string[];
}

/** The values of a leaf, normalized to an array. */
export function krDomainFilterValues(filter: KrDomainFilter): readonly string[] {
  return typeof filter.value === 'string' ? [filter.value] : filter.value;
}

class LiteralReader {
  private index = 0;

  constructor(private readonly text: string) {}

  private get rest(): string {
    return this.text.slice(this.index);
  }

  skipSpace(): void {
    while (/\s/.test(this.rest[0] ?? '')) this.index += 1;
  }

  eat(token: string): void {
    this.skipSpace();
    if (!this.rest.startsWith(token)) {
      throw new Error(`domain literal: expected ${token} at ${this.index} in ${this.text}`);
    }
    this.index += token.length;
  }

  peek(token: string): boolean {
    this.skipSpace();
    return this.rest.startsWith(token);
  }

  string(): string {
    this.skipSpace();
    const quote = this.rest[0];
    if (quote !== "'" && quote !== '"') {
      throw new Error(`domain literal: expected a string at ${this.index} in ${this.text}`);
    }
    this.index += 1;
    let out = '';
    while (this.index < this.text.length) {
      const c = this.text[this.index] as string;
      if (c === '\\') {
        out += this.text[this.index + 1] ?? '';
        this.index += 2;
        continue;
      }
      if (c === quote) {
        this.index += 1;
        return out;
      }
      out += c;
      this.index += 1;
    }
    throw new Error(`domain literal: unterminated string in ${this.text}`);
  }

  done(): boolean {
    this.skipSpace();
    return this.index >= this.text.length;
  }
}

/**
 * Parse a Python domain literal, e.g.
 * [('move_id.l10n_kr_issuance_type', 'in', ('card_payment', 'cash_receipt'))].
 * Throws on anything outside the list-of-tuples grammar Odoo writes.
 */
export function parseKrDomainLiteral(literal: string): readonly KrDomainFilter[] {
  const reader = new LiteralReader(literal);
  reader.eat('[');
  const filters: KrDomainFilter[] = [];
  while (!reader.peek(']')) {
    reader.eat('(');
    const field = reader.string();
    reader.eat(',');
    const operator = reader.string();
    reader.eat(',');
    let value: string | readonly string[];
    if (reader.peek('(')) {
      reader.eat('(');
      const values: string[] = [];
      while (!reader.peek(')')) {
        values.push(reader.string());
        if (!reader.peek(')')) reader.eat(',');
      }
      reader.eat(')');
      value = values;
    } else {
      value = reader.string();
    }
    reader.eat(')');
    filters.push({ field, operator, value });
    if (!reader.peek(']')) reader.eat(',');
  }
  reader.eat(']');
  if (!reader.done()) throw new Error(`domain literal: trailing input in ${literal}`);
  return filters;
}

/** Format a domain as the Python literal Odoo's XML stores (repr shape). */
export function formatKrDomainLiteral(filters: readonly KrDomainFilter[]): string {
  const quote = (value: string): string => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  const leaves = filters.map((filter) => {
    const value =
      typeof filter.value === 'string'
        ? quote(filter.value)
        : `(${filter.value.map(quote).join(', ')})`;
    return `(${quote(filter.field)}, ${quote(filter.operator)}, ${value})`;
  });
  return `[${leaves.join(', ')}]`;
}

/** A term of an aggregation formula: line code and expression label. */
export interface KrAggregationTerm {
  readonly lineCode: string;
  readonly expressionLabel: string;
}

/**
 * _get_aggregation_terms_details for one formula (account_report.py:972-995):
 * whitespace and parentheses are removed, the formula splits on -+/*, numeric
 * terms (coefficients) are skipped and every remaining term is
 * line_code.expression_label, deduplicated in first-seen order.
 */
export function krAggregationTerms(formula: string): readonly KrAggregationTerm[] {
  const terms: KrAggregationTerm[] = [];
  const seen = new Set<string>();
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const parts = term.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new Error(`aggregation formula: bad term '${term}' in ${formula}`);
    }
    const key = term;
    if (seen.has(key)) continue;
    seen.add(key);
    terms.push({ lineCode: parts[0], expressionLabel: parts[1] });
  }
  return terms;
}

/** A tax_tags formula: tag name plus the sign of its leading '-'. */
export interface KrTaxTagFormula {
  readonly name: string;
  readonly negated: boolean;
}

/** _get_tax_tags_domain's formula reading (account_account_tag.py:87-95). */
export function krTaxTagFormula(formula: string): KrTaxTagFormula {
  const name = formula.replace(/^-+/, '');
  return { name, negated: name !== formula };
}

/** Options an external expression's subformula carries. */
export interface KrExternalFormula {
  readonly editable: boolean;
  /** Decimal places to round to; null when the subformula sets none. */
  readonly rounding: number | null;
}

/**
 * Read an external subformula (account_report.py:606-611): semicolon-separated
 * options, 'editable' and 'rounding=<n>'; absent or empty means neither.
 */
export function krExternalFormula(subformula: string | null | undefined): KrExternalFormula {
  if (!subformula) return { editable: false, rounding: null };
  let editable = false;
  let rounding: number | null = null;
  for (const raw of subformula.split(';')) {
    const option = raw.trim();
    if (option === 'editable') editable = true;
    else if (option.startsWith('rounding=')) {
      const value = Number(option.slice('rounding='.length));
      if (Number.isNaN(value))
        throw new Error(`external subformula: bad rounding in ${subformula}`);
      rounding = value;
    }
  }
  return { editable, rounding };
}

/**
 * Build the domain of a VAT report box from typed criteria: the move's proof
 * of issuance and the tax tags it aggregates. Odoo writes these domains inline
 * in the report XML; single values use '=' (issuance) or a scalar 'in' (tags),
 * several use an 'in' tuple, exactly as the XML shows.
 */
export function krIssuanceTagDomain(
  issuanceTypes: readonly KrMoveIssuanceType[],
  tagNames: readonly string[],
): readonly KrDomainFilter[] {
  const filters: KrDomainFilter[] = [];
  if (issuanceTypes.length > 0) {
    filters.push({
      field: 'move_id.l10n_kr_issuance_type',
      operator: issuanceTypes.length === 1 ? '=' : 'in',
      value: issuanceTypes.length === 1 ? (issuanceTypes[0] as string) : issuanceTypes,
    });
  }
  if (tagNames.length > 0) {
    filters.push({
      field: 'tax_tag_ids',
      operator: 'in',
      value: tagNames.length === 1 ? (tagNames[0] as string) : tagNames,
    });
  }
  return filters;
}
