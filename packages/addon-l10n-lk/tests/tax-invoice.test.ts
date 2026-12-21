import { describe, expect, test } from 'bun:test';

import {
  LK_TAX_GROUP_XMLIDS,
  computeLkVatRegistered,
  hasLkTaxableTaxes,
  isLkTaxInvoice,
  useLkTaxInvoiceSequence,
  type LkTaxInvoiceInput,
  type LkTaxLine,
} from '@odoo/addon-l10n-lk';

const G = LK_TAX_GROUP_XMLIDS;
const line = (...groups: string[]): LkTaxLine => ({ isProduct: true, taxGroupXmlids: groups });
const nonProduct = (...groups: string[]): LkTaxLine => ({
  isProduct: false,
  taxGroupXmlids: groups,
});

const taxInvoice = (overrides: Partial<LkTaxInvoiceInput> = {}): LkTaxInvoiceInput => ({
  fiscalCountryCode: 'LK',
  companyVatRegistered: true,
  commercialPartnerVatRegistered: true,
  hasDebitOrigin: false,
  hasTaxableTaxes: true,
  ...overrides,
});

describe('computeLkVatRegistered (l10n_lk res_partner.py)', () => {
  test('13+ digits ending in 7000 are VAT registered', () => {
    // Odoo test_vat_suffix_auto_detection and the demo company VAT
    expect(computeLkVatRegistered('1234567897000')).toBe(true);
    expect(computeLkVatRegistered('12345678901237000')).toBe(true);
    expect(computeLkVatRegistered('123456789-7000')).toBe(true);
    expect(computeLkVatRegistered('12 34 56 78 90 12 3 7000')).toBe(true);
  });

  test('too few digits or another suffix is not VAT registered', () => {
    expect(computeLkVatRegistered('1234567890000')).toBe(false);
    expect(computeLkVatRegistered('123456789')).toBe(false);
    expect(computeLkVatRegistered('12345678-7000')).toBe(false);
    expect(computeLkVatRegistered('12345678901237001')).toBe(false);
    expect(computeLkVatRegistered(null)).toBe(false);
    expect(computeLkVatRegistered('')).toBe(false);
  });
});

describe('hasLkTaxableTaxes (l10n_lk account_move.py)', () => {
  test('18% and zero-rated lines qualify', () => {
    // Odoo test_tax_invoice_requires_taxable_taxes
    expect(hasLkTaxableTaxes([line(G.taxable18)])).toBe(true);
    expect(hasLkTaxableTaxes([line(G.taxable18, G.zeroRated)])).toBe(true);
    expect(hasLkTaxableTaxes([line(G.zeroRated)])).toBe(true);
  });

  test('exempt, mixed and untaxed lines do not qualify', () => {
    expect(hasLkTaxableTaxes([line('l10n_lk_tax_group_exempt')])).toBe(false);
    expect(hasLkTaxableTaxes([line('l10n_lk_tax_group_exempt', G.taxable18)])).toBe(false);
    expect(hasLkTaxableTaxes([line()])).toBe(false);
  });

  test('WHT/AIT are ignored but a WHT-only line is not taxable', () => {
    // Odoo test_wht_ait_taxes_do_not_block_tax_invoice
    expect(hasLkTaxableTaxes([line(G.taxable18, G.wht), line(G.taxable18)])).toBe(true);
    expect(hasLkTaxableTaxes([line(G.taxable18), line(G.ait)])).toBe(false);
    expect(hasLkTaxableTaxes([line(G.taxable18), line('l10n_lk_tax_group_exempt')])).toBe(false);
  });

  test('sections and notes are ignored', () => {
    // Odoo test_section_and_note_lines_ignored_by_has_taxable_taxes
    expect(hasLkTaxableTaxes([line(G.taxable18), nonProduct()])).toBe(true);
    expect(hasLkTaxableTaxes([nonProduct()])).toBe(false);
    expect(hasLkTaxableTaxes([])).toBe(false);
  });

  test('the group identities are inputs', () => {
    const custom = { taxable18: 'a', zeroRated: 'b', wht: 'c', ait: 'd' };
    expect(hasLkTaxableTaxes([line('a')], custom)).toBe(true);
    expect(hasLkTaxableTaxes([line('b', 'c')], custom)).toBe(true);
    expect(hasLkTaxableTaxes([line(G.taxable18)], custom)).toBe(false);
  });
});

describe('isLkTaxInvoice (l10n_lk account_move.py)', () => {
  test('all conditions must hold', () => {
    // Odoo test_tax_invoice_requires_both_vat_registered
    expect(isLkTaxInvoice(taxInvoice())).toBe(true);
    expect(isLkTaxInvoice(taxInvoice({ companyVatRegistered: false }))).toBe(false);
    expect(isLkTaxInvoice(taxInvoice({ commercialPartnerVatRegistered: false }))).toBe(false);
    expect(isLkTaxInvoice(taxInvoice({ fiscalCountryCode: 'US' }))).toBe(false);
    expect(isLkTaxInvoice(taxInvoice({ hasDebitOrigin: true }))).toBe(false);
    expect(isLkTaxInvoice(taxInvoice({ hasTaxableTaxes: false }))).toBe(false);
  });
});

describe('useLkTaxInvoiceSequence (l10n_lk account_move.py)', () => {
  test('LK sale invoices of VAT-registered companies, refunds excluded', () => {
    const base = {
      fiscalCountryCode: 'LK',
      companyVatRegistered: true,
      isSaleDocument: true,
      moveType: 'out_invoice',
    };
    // Odoo test_non_lk_documents_do_not_use_lk_sequence
    expect(useLkTaxInvoiceSequence(base)).toBe(true);
    expect(useLkTaxInvoiceSequence({ ...base, moveType: 'out_refund' })).toBe(false);
    expect(
      useLkTaxInvoiceSequence({ ...base, moveType: 'in_invoice', isSaleDocument: false }),
    ).toBe(false);
    expect(useLkTaxInvoiceSequence({ ...base, fiscalCountryCode: 'US' })).toBe(false);
    expect(useLkTaxInvoiceSequence({ ...base, companyVatRegistered: false })).toBe(false);
    expect(
      useLkTaxInvoiceSequence({ ...base, moveType: 'out_receipt', isSaleDocument: false }),
    ).toBe(false);
  });
});
