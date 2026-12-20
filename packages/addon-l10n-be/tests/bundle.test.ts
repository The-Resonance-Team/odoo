import { describe, expect, test } from 'bun:test';

import {
  BE_ACCOUNTS,
  BE_DEPRECIATION_MODELS,
  BE_FISCAL_POSITIONS,
  BE_TAXES,
  BE_TAX_GROUPS,
  beTemplateAccounts,
} from '@odoo/addon-l10n-be';

// Every count is the CSV row count of odoo-old/addons/l10n_be/data/template at
// Odoo 20 commit 67611077d3ee.
describe('Belgium chart bundle', () => {
  test('pins the row counts of the template data', () => {
    expect(BE_ACCOUNTS.be.length).toBe(429);
    expect(BE_ACCOUNTS.beComp.length).toBe(68);
    expect(BE_ACCOUNTS.beAsso.length).toBe(43);
    expect(BE_TAX_GROUPS.length).toBe(4);
    expect(BE_TAXES.length).toBe(92);
    expect(BE_FISCAL_POSITIONS.length).toBe(7);
    expect(BE_DEPRECIATION_MODELS.length).toBe(6);
  });

  test('a child template loads the parent rows too', () => {
    // be_comp/be_asso share no xmlid with be: 429 + 68 and 429 + 43.
    expect(beTemplateAccounts('be').length).toBe(429);
    expect(beTemplateAccounts('be_comp').length).toBe(497);
    expect(beTemplateAccounts('be_asso').length).toBe(472);
    const comp = new Map(beTemplateAccounts('be_comp').map((row) => [row.xmlid, row]));
    expect(comp.get('a400')?.code).toBe('400');
    expect(comp.get('a743')?.code).toBe('743');
    expect(comp.has('a643')).toBe(true);
    const asso = new Map(beTemplateAccounts('be_asso').map((row) => [row.xmlid, row]));
    expect(asso.has('a644')).toBe(true);
    // a643 exists only in the child templates, with a different meaning:
    // operating charges for companies, gifts for associations.
    expect(asso.get('a643')?.name.en_US).toBe('Gifts');
    expect(comp.get('a643')?.name.en_US).toBe('Miscellaneous Operating Charges');
    expect(BE_ACCOUNTS.be.some((row) => row.xmlid === 'a643')).toBe(false);
  });

  test('tax groups are the four Belgian VAT rates', () => {
    expect(
      BE_TAX_GROUPS.map((g) => [g.xmlid, g.name.en_US, g.countryCode, g.posReceiptLabel]),
    ).toEqual([
      ['tax_group_tva_21', 'VAT 21%', 'BE', 'A'],
      ['tax_group_tva_12', 'VAT 12%', 'BE', 'B'],
      ['tax_group_tva_6', 'VAT 6%', 'BE', 'C'],
      ['tax_group_tva_0', 'VAT 0%', 'BE', 'D'],
    ]);
    expect(BE_TAX_GROUPS[0]?.name.fr).toBe('TVA 21%');
    expect(BE_TAX_GROUPS[0]?.name.nl).toBe('BTW 21%');
    expect(BE_TAX_GROUPS[0]?.name.de).toBe('MwSt. 21%');
  });

  test('a sale tax keeps its repartition lines and tags', () => {
    const sale21 = BE_TAXES.find((tax) => tax.xmlid === 'attn_VAT-OUT-21-L');
    expect(sale21).toBeDefined();
    expect(sale21?.amount).toBe('21.0');
    expect(sale21?.amountType).toBe('percent');
    expect(sale21?.typeTaxUse).toBe('sale');
    expect(sale21?.taxGroupXmlid).toBe('tax_group_tva_21');
    expect(sale21?.fiscalPositionXmlids).toEqual([
      'fiscal_position_template_1',
      'fiscal_position_template_5',
    ]);
    expect(
      sale21?.repartitionLines.map((line) => [
        line.repartitionType,
        line.documentType,
        line.tagNames,
      ]),
    ).toEqual([
      ['base', 'invoice', ['03']],
      ['tax', 'invoice', ['54']],
      ['base', 'refund', ['49']],
      ['tax', 'refund', ['64']],
    ]);
    expect(sale21?.repartitionLines[1]?.accountXmlid).toBe('a451');
  });

  test('the VAT-disabled purchase taxes are inactive and in the no-subject position', () => {
    for (const xmlid of [
      'attn_VAT-IN-21-ND',
      'attn_VAT-IN-12-ND',
      'attn_VAT-IN-06-ND',
      'attn_VAT-IN-00-ND',
    ]) {
      const tax = BE_TAXES.find((row) => row.xmlid === xmlid);
      expect(tax).toBeDefined();
      expect(tax?.active).toBe(false);
      expect(tax?.fiscalPositionXmlids).toEqual(['fiscal_position_template_7']);
    }
  });

  test('fiscal positions carry their account mappings', () => {
    const byXmlid = new Map(BE_FISCAL_POSITIONS.map((row) => [row.xmlid, row]));
    const noVat = byXmlid.get('fiscal_position_template_7');
    expect(noVat?.name.en_US).toBe('Not Subject to VAT');
    expect(noVat?.active).toBe(false);
    expect(noVat?.sequence).toBe(5);
    const intra = byXmlid.get('fiscal_position_template_3');
    expect(intra?.countryGroupXmlid).toBe('account.europe_vat');
    expect(intra?.vatRequired).toBe(true);
    expect(intra?.accountMappings).toEqual([
      { srcXmlid: 'a7000', destXmlid: 'a7006' },
      { srcXmlid: 'a7001', destXmlid: 'a70061' },
    ]);
    expect(byXmlid.get('fiscal_position_template_1')?.countryCode).toBe('BE');
    expect(byXmlid.get('fiscal_position_template_2')?.note?.en_US).toBe(
      'VAT Exempt – Export outside the EU – Article 39 of the VAT code',
    );
  });

  test('every cross reference resolves', () => {
    const accounts = new Set(beTemplateAccounts('be_comp').map((row) => row.xmlid));
    const taxes = new Set(BE_TAXES.map((row) => row.xmlid));
    const groups = new Set(BE_TAX_GROUPS.map((row) => row.xmlid));
    const positions = new Set(BE_FISCAL_POSITIONS.map((row) => row.xmlid));
    for (const tax of BE_TAXES) {
      const group = tax.taxGroupXmlid;
      if (group) expect(groups.has(group)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(positions.has(fp)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
    for (const position of BE_FISCAL_POSITIONS) {
      for (const mapping of position.accountMappings) {
        expect(accounts.has(mapping.srcXmlid)).toBe(true);
        expect(accounts.has(mapping.destXmlid)).toBe(true);
      }
    }
  });
});
