import { describe, expect, test } from 'bun:test';

import {
  EMPTY_OSS_TAG_XML_IDS,
  EU_TAG_MAP,
  OSS_TAG_XML_ID,
  ossTagMapping,
  ossTagXmlIds,
} from '../index';

// Odoo source: odoo-old/addons/l10n_eu_oss/models/eu_tag_map.py:17-238,
// res_company.py:201-226.
describe('EU_TAG_MAP', () => {
  test('keeps all 32 chart templates', () => {
    expect(Object.keys(EU_TAG_MAP)).toHaveLength(32);
  });

  test('Belgium reuses its tax report line tags', () => {
    expect(EU_TAG_MAP.be_comp).toEqual({
      invoice_base_tag: 'l10n_be.tax_report_line_47_tag',
      invoice_tax_tag: null,
      refund_base_tag: 'l10n_be.tax_report_line_49_tag',
      refund_tax_tag: null,
    });
    expect(EU_TAG_MAP.be_asso).toEqual(EU_TAG_MAP.be_comp);
  });

  test('Spain, France and Denmark map base tags; Germany and Austria map none', () => {
    expect(EU_TAG_MAP.es_common?.invoice_base_tag).toBe('l10n_es.mod_303_casilla_123_balance');
    expect(EU_TAG_MAP.es_pymes?.invoice_base_tag).toBe('l10n_es.mod_303_casilla_123_balance');
    expect(EU_TAG_MAP.fr?.invoice_base_tag).toBe('l10n_fr_account.tax_report_E3_tag');
    expect(EU_TAG_MAP.fr?.refund_base_tag).toBe('l10n_fr_account.tax_report_F8_tag');
    expect(EU_TAG_MAP.dk?.invoice_base_tag).toBe(
      'l10n_dk.account_tax_report_line_section_b_products_non_eu_tag',
    );
    expect(EU_TAG_MAP.de_skr03).toEqual(EMPTY_OSS_TAG_XML_IDS);
    expect(EU_TAG_MAP.at).toEqual(EMPTY_OSS_TAG_XML_IDS);
  });

  test('the four Spanish chart variants share one mapping', () => {
    for (const chart of ['es_assec', 'es_common', 'es_full', 'es_pymes']) {
      expect(EU_TAG_MAP[chart]).toEqual(EU_TAG_MAP.es_common);
    }
  });
});

describe('ossTagXmlIds', () => {
  test('falls back to the all-null mapping for an unknown chart', () => {
    expect(ossTagXmlIds('unknown')).toEqual(EMPTY_OSS_TAG_XML_IDS);
    expect(ossTagXmlIds(null)).toEqual(EMPTY_OSS_TAG_XML_IDS);
    expect(ossTagXmlIds(undefined)).toEqual(EMPTY_OSS_TAG_XML_IDS);
  });

  test('returns the chart mapping when known', () => {
    expect(ossTagXmlIds('be_comp')).toBe(EU_TAG_MAP.be_comp);
  });
});

describe('ossTagMapping', () => {
  test('unions the country tag with the OSS tag on each repartition line', () => {
    expect(ossTagMapping('be_comp')).toEqual({
      invoice_base_tag: ['l10n_be.tax_report_line_47_tag', OSS_TAG_XML_ID],
      invoice_tax_tag: [OSS_TAG_XML_ID],
      refund_base_tag: ['l10n_be.tax_report_line_49_tag', OSS_TAG_XML_ID],
      refund_tax_tag: [OSS_TAG_XML_ID],
    });
  });

  test('an unknown chart keeps only the OSS tag', () => {
    expect(ossTagMapping('nope')).toEqual({
      invoice_base_tag: [OSS_TAG_XML_ID],
      invoice_tax_tag: [OSS_TAG_XML_ID],
      refund_base_tag: [OSS_TAG_XML_ID],
      refund_tax_tag: [OSS_TAG_XML_ID],
    });
  });

  test('expandTag models account.report.expression resolution', () => {
    const mapping = ossTagMapping('be_comp', 'oss.tag', (xmlId) =>
      xmlId === 'l10n_be.tax_report_line_47_tag' ? ['matching-1', 'matching-2'] : [xmlId],
    );
    expect(mapping.invoice_base_tag).toEqual(['matching-1', 'matching-2', 'oss.tag']);
  });

  test('the recordset union collapses duplicates', () => {
    expect(ossTagMapping('at', 'oss.tag').invoice_base_tag).toEqual(['oss.tag']);
    expect(ossTagMapping('be_comp', 'dup', () => ['dup']).invoice_base_tag).toEqual(['dup']);
  });
});
