import { describe, expect, test } from 'bun:test';

import { pintMyImportCustomerValues, type PintMyXmlTree } from '@odoo/addon-l10n-my-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py:137-146.
// invoice_no_taxes.xml has the supplier PartyLegalEntity CompanyID C2584563200
// and the customer one C2584563201.

interface FakeEntry {
  readonly companyId: string | null;
}

function fakeTree(entries: Readonly<Record<string, FakeEntry | null>>): PintMyXmlTree & {
  readonly calls: string[];
} {
  const calls: string[] = [];
  return {
    calls,
    find(path: string) {
      calls.push(path);
      const entry = entries[path];
      if (!entry) {
        return null;
      }
      return {
        findtext: (textPath: string) => (textPath === './{*}CompanyID' ? entry.companyId : null),
      };
    },
  };
}

describe('PINT MY import customer values', () => {
  test('a sale reads the customer PartyLegalEntity CompanyID', () => {
    const tree = fakeTree({
      './{*}AccountingCustomerParty/{*}Party/{*}PartyLegalEntity': { companyId: 'C2584563201' },
    });
    expect(pintMyImportCustomerValues({ odooDocumentType: 'sale', tree })).toEqual({
      vat: 'C2584563201',
    });
    expect(tree.calls).toEqual(['./{*}AccountingCustomerParty/{*}Party/{*}PartyLegalEntity']);
  });

  test('a purchase reads the supplier PartyLegalEntity CompanyID', () => {
    const tree = fakeTree({
      './{*}AccountingSupplierParty/{*}Party/{*}PartyLegalEntity': { companyId: 'C2584563200' },
    });
    expect(pintMyImportCustomerValues({ odooDocumentType: 'purchase', tree })).toEqual({
      vat: 'C2584563200',
    });
  });

  test('an absent PartyLegalEntity leaves the parent VAT untouched', () => {
    const tree = fakeTree({});
    expect(pintMyImportCustomerValues({ odooDocumentType: 'sale', tree })).toBeUndefined();
  });

  test('an absent CompanyID is written as null', () => {
    const tree = fakeTree({
      './{*}AccountingCustomerParty/{*}Party/{*}PartyLegalEntity': { companyId: null },
    });
    expect(pintMyImportCustomerValues({ odooDocumentType: 'sale', tree })).toEqual({ vat: null });
  });
});
