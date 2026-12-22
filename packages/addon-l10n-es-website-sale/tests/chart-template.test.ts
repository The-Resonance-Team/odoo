import { describe, expect, test } from 'bun:test';

import {
  esSimplifiedJournalTemplateValues,
  SIMPLIFIED_JOURNAL_CODE,
  SIMPLIFIED_JOURNAL_NAME,
  SIMPLIFIED_JOURNAL_TYPE,
  SIMPLIFIED_JOURNAL_XMLID,
  type SimplifiedJournalSource,
} from '@odoo/addon-l10n-es-website-sale';

// Ported from odoo-old/addons/l10n_es_website_sale/models/account_chart_template.py:9-32
// (Odoo 20 @ 67611077d3ee).
function source(overrides: Partial<SimplifiedJournalSource> = {}): SimplifiedJournalSource {
  return {
    saleJournal: { defaultAccountId: 42 },
    companyIncomeAccountId: 7,
    ...overrides,
  };
}

describe('simplified journal template values (account_chart_template.py:9-32)', () => {
  test('the journal is a hidden sale journal named Simplified Invoice with code SINV', () => {
    expect(esSimplifiedJournalTemplateValues(source())).toEqual({
      [SIMPLIFIED_JOURNAL_XMLID]: {
        name: 'Simplified Invoice',
        type: 'sale',
        code: 'SINV',
        show_on_dashboard: false,
        default_account_id: 42,
      },
    });
  });

  test('the Sales journal default account is used when the journal exists (account_chart_template.py:18-23)', () => {
    const values = esSimplifiedJournalTemplateValues(
      source({ saleJournal: { defaultAccountId: 42 }, companyIncomeAccountId: 7 }),
    );
    expect(values[SIMPLIFIED_JOURNAL_XMLID].default_account_id).toBe(42);
  });

  test('the company income account is the fallback when the Sales journal is absent (account_chart_template.py:19-23)', () => {
    const values = esSimplifiedJournalTemplateValues(
      source({ saleJournal: null, companyIncomeAccountId: 7 }),
    );
    expect(values[SIMPLIFIED_JOURNAL_XMLID].default_account_id).toBe(7);
  });

  test('a Sales journal without a default account does not fall back (account_chart_template.py:18-23)', () => {
    const values = esSimplifiedJournalTemplateValues(
      source({ saleJournal: { defaultAccountId: null }, companyIncomeAccountId: 7 }),
    );
    expect(values[SIMPLIFIED_JOURNAL_XMLID].default_account_id).toBeUndefined();
  });

  test('no account at all leaves default_account_id out (account_chart_template.py:30-31)', () => {
    const values = esSimplifiedJournalTemplateValues(
      source({ saleJournal: null, companyIncomeAccountId: null }),
    );
    expect('default_account_id' in values[SIMPLIFIED_JOURNAL_XMLID]).toBe(false);
  });

  test('shared constants match the Odoo values', () => {
    expect(SIMPLIFIED_JOURNAL_XMLID).toBe('simplified_journal');
    expect(SIMPLIFIED_JOURNAL_NAME).toBe('Simplified Invoice');
    expect(SIMPLIFIED_JOURNAL_TYPE).toBe('sale');
    expect(SIMPLIFIED_JOURNAL_CODE).toBe('SINV');
  });
});
