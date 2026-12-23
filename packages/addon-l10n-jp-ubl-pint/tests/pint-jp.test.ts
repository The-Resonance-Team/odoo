import { describe, expect, test } from 'bun:test';

import { canExportSelfbilling } from '@odoo/addon-account-edi-ubl-cii';

import {
  PINT_JP_CUSTOMIZATION_ID,
  exportPintJpInvoiceFilename,
  getPintJpCustomizationId,
} from '../index';

// Source: odoo-old/addons/l10n_jp_ubl_pint/models/account_edi_xml_pint_jp.py:23-29
// and the exported invoice at tests/expected_xmls/invoice.xml.

describe('JP PINT identifiers and filename', () => {
  test('filename replaces every slash and uses the pint_jp suffix', () => {
    expect(exportPintJpInvoiceFilename('INV/2019/00001')).toBe('INV_2019_00001_pint_jp.xml');
    expect(exportPintJpInvoiceFilename('INV')).toBe('INV_pint_jp.xml');
  });

  test('billing has the JP customization id, selfbilling has none', () => {
    expect(getPintJpCustomizationId()).toBe('urn:peppol:pint:billing-1@jp-1');
    expect(getPintJpCustomizationId('billing')).toBe(PINT_JP_CUSTOMIZATION_ID);
    expect(getPintJpCustomizationId('selfbilling')).toBeUndefined();
    expect(canExportSelfbilling(getPintJpCustomizationId('selfbilling'))).toBe(false);
  });
});
