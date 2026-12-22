import { describe, expect, test } from 'bun:test';

import {
  esSelectSimplifiedInvoiceJournal,
  esSimplifiedInvoiceJournalSearchDomain,
  SIMPLIFIED_INVOICE_JOURNAL_FIELD_DOMAIN,
  SIMPLIFIED_INVOICE_JOURNAL_HELP,
  SIMPLIFIED_INVOICE_JOURNAL_LABEL,
} from '@odoo/addon-l10n-es-website-sale';

// Ported from odoo-old/addons/l10n_es_website_sale/models/website.py:7-29
// (Odoo 20 @ 67611077d3ee).
describe('website simplified-invoice journal (website.py:7-29)', () => {
  test('the field is labelled and restricted to sale journals (website.py:7-16)', () => {
    expect(SIMPLIFIED_INVOICE_JOURNAL_LABEL).toBe('Simplified Invoice Journal');
    expect(SIMPLIFIED_INVOICE_JOURNAL_HELP).toBe(
      'Journal used for simplified invoices generated from eCommerce.',
    );
    expect(SIMPLIFIED_INVOICE_JOURNAL_FIELD_DOMAIN).toEqual([['type', '=', 'sale']]);
  });

  test('the fallback search is company-scoped, of type sale and code SINV (website.py:25-29)', () => {
    expect(esSimplifiedInvoiceJournalSearchDomain(7)).toEqual([
      ['company_id', 'in', [7, false]],
      ['type', '=', 'sale'],
      ['code', '=', 'SINV'],
    ]);
  });

  test('the chart-template ref wins over the search result (website.py:23-24)', () => {
    const chartRef = { id: 11 };
    const searched = { id: 22 };
    expect(esSelectSimplifiedInvoiceJournal(chartRef, searched)).toBe(chartRef);
  });

  test('the search result is the fallback when the ref is absent', () => {
    const searched = { id: 22 };
    expect(esSelectSimplifiedInvoiceJournal(null, searched)).toBe(searched);
    expect(esSelectSimplifiedInvoiceJournal(null, null)).toBeNull();
  });
});
