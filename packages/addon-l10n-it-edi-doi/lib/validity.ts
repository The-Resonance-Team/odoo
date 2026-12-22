// Declaration of Intent validity decisions.
//
// Source: odoo-old/addons/l10n_it_edi_doi/models/declaration_of_intent.py
// :195-235. Odoo iterates a recordset; each function decides one declaration
// and the caller loops. A missing (empty-recordset) company, partner or
// currency is modelled as null and renders "False", as `str(False)` does.

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

import type { DoiCurrencyRef, DoiDeclarationRecord, DoiNamedRef } from './types';

function refName(ref: DoiNamedRef | null): string {
  return ref ? ref.name : 'False';
}

/** `str()` of an Odoo date (or False) inside a translated message. */
function dateText(date: string | null): string {
  return date ?? 'False';
}

/**
 * `_get_validity_errors` (:195-212): company, currency and commercial
 * partner must match the declaration. `partner` is already the commercial
 * partner (`partner.commercial_partner_id`), as Odoo resolves it.
 */
export function getValidityErrors(
  declaration: DoiDeclarationRecord,
  company: DoiNamedRef | null,
  partner: DoiNamedRef | null,
  currency: DoiCurrencyRef | null,
): string[] {
  const errors: string[] = [];
  if (!company || declaration.company.id !== company.id) {
    errors.push(
      `The Declaration of Intent belongs to company ${declaration.company.name}, not ${refName(company)}.`,
    );
  }
  if (!currency || declaration.currency.id !== currency.id) {
    errors.push(
      `The Declaration of Intent uses currency ${declaration.currency.name}, not ${refName(currency)}.`,
    );
  }
  if (!partner || declaration.partner.id !== partner.id) {
    errors.push(
      `The Declaration of Intent belongs to partner ${declaration.partner.name}, not ${refName(partner)}.`,
    );
  }
  return errors;
}

/** What `_get_validity_warnings` reads besides the declaration. */
export interface ValidityWarningsInput {
  readonly declaration: DoiDeclarationRecord;
  readonly company: DoiNamedRef | null;
  readonly partner: DoiNamedRef | null;
  readonly currency: DoiCurrencyRef | null;
  readonly date: string | null;
  readonly invoicedAmount?: number;
  readonly onlyBlocking?: boolean;
  readonly salesOrder?: boolean;
}

/**
 * `_get_validity_warnings` (:214-235): the errors above plus the draft state,
 * and (unless `onlyBlocking` with a non-positive invoiced amount) the active
 * state and, for invoices only, the validity date range.
 */
export function getValidityWarnings(input: ValidityWarningsInput): string[] {
  const { declaration } = input;
  const invoicedAmount = input.invoicedAmount ?? 0;
  const errors: string[] = [
    ...getValidityErrors(declaration, input.company, input.partner, input.currency),
  ];
  if (declaration.state === 'draft') {
    errors.push('The Declaration of Intent is in draft.');
  }
  if (
    compareCurrencyAmounts(invoicedAmount, 0, declaration.currency.rounding) > 0 ||
    !input.onlyBlocking
  ) {
    if (declaration.state !== 'active') {
      errors.push('The Declaration of Intent must be active.');
    }
    if (
      !input.salesOrder &&
      (!input.date || declaration.startDate > input.date || declaration.endDate < input.date)
    ) {
      errors.push(
        `The Declaration of Intent is valid from ${declaration.startDate} to ${declaration.endDate}, not on ${dateText(input.date)}.`,
      );
    }
  }
  return errors;
}
