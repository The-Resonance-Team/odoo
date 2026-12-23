// Odoo 20 source: odoo-old/addons/sale_pdf_quote_builder/models/ir_actions_report.py:88-119, 234-287.
import { describe, expect, test } from 'bun:test';

import {
  formFieldPrefix,
  inheritableFormFieldKeys,
  INHERITABLE_TEXT_FIELD_KEYS,
  mergeFormFieldFlags,
  MULTILINE_FORM_FLAG,
  partitionDocumentsForQuote,
  READONLY_FORM_FLAG,
  stripPdfExtension,
} from '../index';

describe('partitionDocumentsForQuote (_get_product_documents_before_and_after_quote, ir_actions_report.py:88-93)', () => {
  test('hidden and product page documents go before the quotation', () => {
    const documents = [
      { id: 1n, attachedOnSale: 'hidden' },
      { id: 2n, attachedOnSale: 'shown_on_product_page' },
      { id: 3n, attachedOnSale: 'quotation' },
      { id: 4n, attachedOnSale: 'sale_order' },
      { id: 5n, attachedOnSale: null },
    ];
    const { beforeQuote, afterQuote } = partitionDocumentsForQuote(documents);
    expect(beforeQuote.map((document) => document.id)).toEqual([1n, 2n]);
    expect(afterQuote.map((document) => document.id)).toEqual([3n, 4n, 5n]);
  });
});

describe('formFieldPrefix (_update_mapping_and_add_pages_to_writer, ir_actions_report.py:113-117)', () => {
  test('a product document is prefixed with its line and document ids', () => {
    expect(formFieldPrefix({ documentId: 5n, orderLineId: 3n })).toBe(
      'sol_id_3_product_document_id_5__',
    );
  });

  test('a header or footer is prefixed with its document id', () => {
    expect(formFieldPrefix({ documentId: 5n })).toBe('quotation_document_id_5__');
    expect(formFieldPrefix({ documentId: 5n, orderLineId: null })).toBe(
      'quotation_document_id_5__',
    );
  });
});

describe('form field flags (_add_pages_to_writer, ir_actions_report.py:271-273)', () => {
  test('read-only and multiline bits are added to the existing flags', () => {
    expect(READONLY_FORM_FLAG).toBe(1);
    expect(MULTILINE_FORM_FLAG).toBe(1 << 12);
    expect(mergeFormFieldFlags(0)).toBe(4097);
    expect(mergeFormFieldFlags(4)).toBe(4101);
  });
});

describe('inheritableFormFieldKeys (_add_pages_to_writer, ir_actions_report.py:254, 277-283)', () => {
  test('only inheritable keys the parent has and the field lacks', () => {
    expect(INHERITABLE_TEXT_FIELD_KEYS).toEqual(['/FT', '/DA', '/Q']);
    expect(inheritableFormFieldKeys(['/FT'], ['/FT', '/DA', '/Q'])).toEqual(['/DA', '/Q']);
    expect(inheritableFormFieldKeys([], ['/Q', '/FT'])).toEqual(['/FT', '/Q']);
  });

  test('nothing is copied when the field already has the keys', () => {
    expect(inheritableFormFieldKeys(['/FT', '/DA', '/Q'], ['/FT', '/DA', '/Q'])).toEqual([]);
    expect(inheritableFormFieldKeys([], [])).toEqual([]);
  });
});

describe('stripPdfExtension (str.rstrip(".pdf"), ir_actions_report.py:193)', () => {
  test('rstrip takes a character set, not a suffix', () => {
    expect(stripPdfExtension('header.pdf')).toBe('header');
    expect(stripPdfExtension('header')).toBe('header');
    expect(stripPdfExtension('document.pd')).toBe('document');
    expect(stripPdfExtension('document.df')).toBe('document');
  });

  test('only the exact lowercase characters are stripped', () => {
    expect(stripPdfExtension('document.PDF')).toBe('document.PDF');
    expect(stripPdfExtension('')).toBe('');
  });
});
