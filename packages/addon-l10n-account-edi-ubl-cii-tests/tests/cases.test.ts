import { describe, expect, test } from 'bun:test';

import {
  classifyUblCiiImportFileType,
  exportInvoiceFilename,
} from '@odoo/addon-account-edi-ubl-cii';

import {
  DOCUMENT_VALUE_CASES,
  EXPORT_CASES,
  FILENAME_CASES,
  IMPORT_CASES,
  applyXpathSpecs,
  buildXpaths,
  checkDocumentValues,
  compareXmlTrees,
  describeImportFile,
  documentCurrencyCode,
  parseXml,
  parseXpathSpecs,
  recordValueMismatches,
  serializeXml,
  unwrapAttachedDocument,
} from '../index';
import { readFixture } from './fixture';

// Odoo 20 source: odoo-old/addons/l10n_account_edi_ubl_cii_tests/tests.

describe('export cases', () => {
  for (const testCase of EXPORT_CASES) {
    test(`${testCase.id} patches only ignored values`, () => {
      const tree = parseXml(readFixture(testCase.fixture));
      const xpaths = buildXpaths(testCase.xpaths, 'INV_2017_00001.pdf', testCase.lineCount);
      if (!xpaths) {
        expect(compareXmlTrees(tree, tree)).toEqual([]);
        return;
      }
      const applied = applyXpathSpecs(tree, parseXpathSpecs(xpaths));
      if (!applied.ok) {
        throw new Error(applied.message);
      }
      expect(compareXmlTrees(tree, applied.tree)).toEqual([]);
      // The patch must have changed something, otherwise the case is vacuous.
      expect(serializeXml(applied.tree)).not.toBe(serializeXml(tree));
    });
  }
});

describe('filename cases', () => {
  for (const testCase of FILENAME_CASES) {
    test(`${testCase.id} ends with ${testCase.suffix}`, () => {
      const name = exportInvoiceFilename({
        format: testCase.format,
        invoiceName: 'INV/2017/00001',
      });
      expect(name.endsWith(testCase.suffix)).toBe(true);
    });
  }
});

describe('import cases', () => {
  for (const testCase of IMPORT_CASES) {
    test(`${testCase.id} file type`, () => {
      const tree = parseXml(readFixture(testCase.fixture));
      expect(classifyUblCiiImportFileType(describeImportFile(tree))).toBe(testCase.builder);

      const embedded = testCase.embeddedBuilder ? unwrapAttachedDocument(tree).tree : tree;
      if (testCase.embeddedBuilder) {
        expect(embedded).not.toBeNull();
        if (embedded) {
          expect(classifyUblCiiImportFileType(describeImportFile(embedded))).toBe(
            testCase.embeddedBuilder,
          );
        }
      }
      if (testCase.expected.currencyName && embedded) {
        expect(documentCurrencyCode(embedded)).toBe(testCase.expected.currencyName);
      }
    });
  }

  test('the expected values fit the record comparison', () => {
    for (const testCase of IMPORT_CASES) {
      const record = {
        amount_total: testCase.expected.amountTotal,
        amount_tax: testCase.expected.amountTax,
      };
      expect(recordValueMismatches([record], [record])).toEqual([]);
      if (testCase.expected.amountTotal !== undefined) {
        const changed = { ...record, amount_total: testCase.expected.amountTotal + 1 };
        expect(recordValueMismatches([changed], [record])).toHaveLength(1);
      }
    }
  });
});

describe('document value cases', () => {
  for (const testCase of DOCUMENT_VALUE_CASES) {
    test(`${testCase.id} reads the asserted values`, () => {
      expect(checkDocumentValues(readFixture(testCase.fixture), testCase.expectations)).toEqual([]);
    });
  }
});
