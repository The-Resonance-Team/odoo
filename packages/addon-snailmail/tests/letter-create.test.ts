import { describe, expect, test } from 'bun:test';

import {
  A4_PAPERFORMAT_MESSAGE,
  computePrintOptions,
  computeReportFilename,
  DEFAULT_REPORT_NAME,
  isSupportedPaperformat,
  isWebhookSigningKeyConfigured,
  needsStandardReportLayout,
  PRINT_BATCH,
  selectPaperformat,
  selectReportNameSource,
  shouldRetrieveAttachment,
  UNSUPPORTED_EXTERNAL_REPORT_LAYOUTS,
  WEBHOOK_SIGNING_KEY_LENGTH,
} from '@odoo/addon-snailmail';

// Source: odoo-old/addons/snailmail/models/snailmail_letter.py and ir_actions_report.py.
describe('report name', () => {
  // snailmail_letter.py:142-152.
  test('prefers print_report_name, then attachment, then Document', () => {
    expect(selectReportNameSource({ printReportName: 'object.name', attachment: 'x' })).toBe(
      'print-report-name',
    );
    expect(selectReportNameSource({ printReportName: null, attachment: 'x' })).toBe('attachment');
    expect(selectReportNameSource({ printReportName: null, attachment: null })).toBe('default');
  });

  test('the default report name is Document and the filename ends in .pdf', () => {
    expect(DEFAULT_REPORT_NAME).toBe('Document');
    expect(computeReportFilename('INV/2026/0001')).toBe('INV/2026/0001.pdf');
  });
});

describe('paperformat', () => {
  // snailmail_letter.py:165-166, ir_actions_report.py:14-21.
  test('only A4 is supported', () => {
    expect(isSupportedPaperformat({ format: 'A4', pageWidth: 210, pageHeight: 297 })).toBe(true);
    expect(isSupportedPaperformat({ format: 'custom', pageWidth: 210, pageHeight: 297 })).toBe(
      false,
    );
    expect(isSupportedPaperformat({ format: 'custom', pageWidth: 200, pageHeight: 290 })).toBe(
      false,
    );
    expect(isSupportedPaperformat({ format: 'Letter', pageWidth: 216, pageHeight: 279 })).toBe(
      false,
    );
    expect(A4_PAPERFORMAT_MESSAGE).toBe('Please use an A4 Paper format.');
  });

  test('a letter switches to the euro format unless it is the DIN one', () => {
    const values = {
      snailmailLayout: true,
      paperformat: 'letter',
      euroPaperformat: 'euro',
      dinPaperformat: 'din',
    };
    expect(selectPaperformat(values)).toBe('euro');
    expect(selectPaperformat({ ...values, paperformat: 'din' })).toBe('din');
    expect(selectPaperformat({ ...values, snailmailLayout: false })).toBe('letter');
  });
});

describe('report layout', () => {
  // snailmail_letter.py:168-175, ir_actions_report.py:7-12.
  test('the six unsupported layouts need the standard one', () => {
    expect(UNSUPPORTED_EXTERNAL_REPORT_LAYOUTS).toEqual([
      'bubble',
      'wave',
      'folder',
      'center',
      'dual',
      'lines',
    ]);
    for (const layout of UNSUPPORTED_EXTERNAL_REPORT_LAYOUTS) {
      expect(needsStandardReportLayout(layout)).toBe(true);
    }
    expect(needsStandardReportLayout('standard')).toBe(false);
    expect(needsStandardReportLayout(null)).toBe(false);
  });

  test('snailmail never reuses a rendered attachment', () => {
    expect(shouldRetrieveAttachment(true)).toBe(false);
    expect(shouldRetrieveAttachment(false)).toBe(true);
  });
});

describe('print options', () => {
  // snailmail_letter.py:329-336.
  test('the options come from the first letter and are in EUR', () => {
    expect(computePrintOptions({ color: true, cover: false, duplex: true })).toEqual({
      color: true,
      cover: false,
      duplex: true,
      currencyName: 'EUR',
    });
  });

  test('an empty recordset means false options', () => {
    expect(computePrintOptions(null)).toEqual({
      color: false,
      cover: false,
      duplex: false,
      currencyName: 'EUR',
    });
  });

  test('the batch flag is true', () => {
    expect(PRINT_BATCH).toBe(true);
  });
});

describe('webhook signing key', () => {
  // snailmail_letter.py:208-215.
  test('a configured key is reused, a missing one is generated', () => {
    expect(isWebhookSigningKeyConfigured('abc')).toBe(true);
    expect(isWebhookSigningKeyConfigured('')).toBe(false);
    expect(isWebhookSigningKeyConfigured(null)).toBe(false);
  });

  test('secrets.token_hex(16) is 32 hex characters', () => {
    expect(WEBHOOK_SIGNING_KEY_LENGTH).toBe(32);
  });
});
