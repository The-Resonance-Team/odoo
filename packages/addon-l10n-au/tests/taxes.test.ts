import { describe, expect, test } from 'bun:test';

import {
  AU_ACCOUNTS,
  AU_FISCAL_POSITIONS,
  AU_TAXES,
  AU_TAX_GROUPS,
  AU_TAX_TAG_NAMES,
  auTaxAccountClosure,
  auTaxAlternativeLinks,
  auTaxChildrenLinks,
  auTaxesForFiscalPosition,
} from '@odoo/addon-l10n-au';

const tax = (xmlid: string) => {
  const row = AU_TAXES.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`unknown tax ${xmlid}`);
  return row;
};

describe('AU tax bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('taxes are 11 sale + 26 purchase + 1 none, all amount types covered', () => {
    expect(AU_TAXES.filter((row) => row.typeTaxUse === 'sale')).toHaveLength(11);
    expect(AU_TAXES.filter((row) => row.typeTaxUse === 'purchase')).toHaveLength(26);
    expect(AU_TAXES.filter((row) => row.typeTaxUse === 'none')).toHaveLength(1);
    expect(AU_TAXES.filter((row) => row.amountType === 'percent')).toHaveLength(22);
    expect(AU_TAXES.filter((row) => row.amountType === 'division')).toHaveLength(8);
    expect(AU_TAXES.filter((row) => row.amountType === 'group')).toHaveLength(8);
    expect(new Set(AU_TAXES.map((row) => row.xmlid)).size).toBe(38);
  });

  test('17 inactive taxes: the 16 TPAR twins and DGST', () => {
    const inactive = AU_TAXES.filter((row) => !row.active)
      .map((row) => row.xmlid)
      .sort();
    expect(inactive).toHaveLength(17);
    expect(inactive.filter((xmlid) => xmlid.includes('_tpar'))).toHaveLength(16);
    expect(inactive).toContain('au_tax_dgst');
  });

  test('122 repartition lines: 29 taxes with 4, DGST with 6, 8 group taxes with none', () => {
    const sizes = AU_TAXES.map((row) => row.repartitionLines.length);
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBe(122);
    expect(sizes.filter((size) => size === 4)).toHaveLength(29);
    expect(sizes.filter((size) => size === 6)).toHaveLength(1);
    expect(sizes.filter((size) => size === 0)).toHaveLength(8);
    expect(tax('au_tax_dgst').repartitionLines).toHaveLength(6);
  });

  test('every tax reference resolves inside the bundle', () => {
    const groups = new Set(AU_TAX_GROUPS.map((group) => group.xmlid));
    const positions = new Set(AU_FISCAL_POSITIONS.map((fp) => fp.xmlid));
    const taxes = new Set(AU_TAXES.map((row) => row.xmlid));
    const accounts = new Set(AU_ACCOUNTS.map((account) => account.xmlid));
    for (const row of AU_TAXES) {
      if (row.taxGroupXmlid) expect(groups.has(row.taxGroupXmlid)).toBe(true);
      for (const fp of row.fiscalPositionXmlids) expect(positions.has(fp)).toBe(true);
      for (const original of row.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      for (const child of row.childrenTaxXmlids) expect(taxes.has(child)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('the standard sale tax is fully specified', () => {
    const row = tax('au_tax_sale_10');
    expect(row.name).toEqual({ en_US: '10% GST' });
    expect(row.description).toEqual({ en_US: 'GST Sales' });
    expect(row.invoiceLabel).toEqual({ en_US: '10% GST' });
    expect(row.amount).toBe('10.0');
    expect(row.amountType).toBe('percent');
    expect(row.taxGroupXmlid).toBe('tax_group_gst_10');
    expect(row.sequence).toBe(1);
    expect(row.taxScope).toBeNull();
    expect(row.active).toBe(true);
    expect(row.includeBaseAmount).toBe(false);
    expect(row.fiscalPositionXmlids).toEqual(['l10n_au_domestic_fiscal_position']);
    expect(row.repartitionLines.map((line) => line.tagNames)).toEqual([
      ['G1'],
      ['G1'],
      ['G1'],
      ['G1'],
    ]);
    expect(row.repartitionLines[1]).toEqual({
      repartitionType: 'tax',
      documentType: 'invoice',
      factorPercent: '100',
      useInTaxClosing: null,
      tagNames: ['G1'],
      accountXmlid: 'au_21310',
    });
  });

  test('DGST moves -100% to the deferred liability and +100% to GST paid', () => {
    const row = tax('au_tax_dgst');
    expect(row.amountType).toBe('division');
    expect(row.priceIncludeOverride).toBe('tax_included');
    expect(row.typeTaxUse).toBe('none');
    expect(
      row.repartitionLines.map((line) => [
        line.repartitionType,
        line.documentType,
        line.factorPercent,
        line.tagNames,
        line.accountXmlid,
      ]),
    ).toEqual([
      ['base', 'invoice', '100', [], null],
      ['tax', 'invoice', '-100', ['G18', '7A'], 'au_21340'],
      ['tax', 'invoice', '100', ['G11', 'ONLY'], 'au_21330'],
      ['base', 'refund', '100', [], null],
      ['tax', 'refund', '-100', ['G18', '7A'], 'au_21340'],
      ['tax', 'refund', '100', ['G11', 'ONLY'], 'au_21330'],
    ]);
  });

  test('a no-ABN group tax combines its child taxes and replaces the standard one', () => {
    const row = tax('au_tax_purchase_10_service_tpar_no_abn');
    expect(row.amountType).toBe('group');
    expect(row.active).toBe(false);
    expect(row.childrenTaxXmlids).toEqual(['au_tax_purchase_10_service_tpar', 'au_tax_witheld']);
    expect(row.originalTaxXmlids).toEqual(['au_tax_purchase_10_service']);
    expect(row.fiscalPositionXmlids).toEqual(['fiscal_position_tpar_partner_no_abn']);
    expect(row.repartitionLines).toEqual([]);
  });

  test('the no-ABN withholding tax is a -47% purchase tax on W4', () => {
    const row = tax('au_tax_witheld');
    expect(row.name).toEqual({ en_US: 'No ABN' });
    expect(row.amount).toBe('-47.0');
    expect(row.taxScope).toBe('service');
    expect(row.sequence).toBe(1000);
    expect(row.repartitionLines[1]?.tagNames).toEqual(['l10n_au.tax_withheld_tag', 'W4']);
    expect(row.repartitionLines[1]?.accountXmlid).toBe('au_21380');
  });

  test('the domestic fiscal position groups 19 taxes, OS groups three', () => {
    expect(auTaxesForFiscalPosition('l10n_au_domestic_fiscal_position')).toHaveLength(19);
    expect(auTaxesForFiscalPosition('fiscal_position_os_partner').map((row) => row.xmlid)).toEqual([
      'au_tax_sale_0',
      'au_tax_purchase_0_service',
      'au_tax_purchase_taxable_import_service',
    ]);
  });

  test('the tax account closure is the referenced accounts in chart order', () => {
    const closure = auTaxAccountClosure();
    expect(closure.length).toBeGreaterThan(0);
    expect(closure.map((account) => account.xmlid)).toContain('au_21310');
    expect(closure.map((account) => account.xmlid)).toContain('au_21340');
    const referenced = new Set(
      AU_TAXES.flatMap((row) =>
        row.repartitionLines
          .map((line) => line.accountXmlid)
          .filter((xmlid): xmlid is string => xmlid !== null),
      ),
    );
    expect(closure).toHaveLength(referenced.size);
    expect(closure.map((account) => account.code)).toEqual(
      [...closure].map((account) => account.code).sort(),
    );
  });

  test('alternative and children graphs are flat links', () => {
    expect(auTaxAlternativeLinks()).toHaveLength(17);
    expect(auTaxChildrenLinks()).toHaveLength(16);
    expect(auTaxAlternativeLinks()).toContainEqual({
      taxXmlid: 'au_tax_purchase_10_service_tpar_no_abn',
      originalTaxXmlid: 'au_tax_purchase_10_service',
    });
  });

  test('the tax tag name list is first-seen from the repartition lines', () => {
    expect(AU_TAX_TAG_NAMES).toEqual([
      'l10n_au.tax_withheld_tag',
      'W4',
      'W3',
      'G1',
      'G2',
      'G3',
      'G4',
      'G7',
      'G11',
      'Service',
      'G10',
      'G14',
      'l10n_au.service_tag',
      'G13',
      'G15',
      'ONLY',
      'G18',
      '7A',
      '1F',
      '1E',
      'F1',
      '7D',
      '7C',
      'T7',
      'W1',
      'W2',
      '1C',
    ]);
  });
});
