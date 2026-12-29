import { describe, expect, test } from 'bun:test';

import { classifyWkhtmltopdfResult } from '../index';

// Odoo 20 source: odoo-old/addons/base_report_wkhtmltox/models/ir_actions_report.py
//   _run_pdf_engine_without_processing :461-489

describe('classifyWkhtmltopdfResult', () => {
  test('a zero return code is a success', () => {
    expect(
      classifyWkhtmltopdfResult({
        returnCode: 0,
        lastBodyIndex: 2,
        isPatchedQt: false,
        inTest: false,
        stderr: 'ignored',
      }),
    ).toEqual({ action: 'ok' });
  });

  test('a single body failure with unpatched Qt is only a warning', () => {
    expect(
      classifyWkhtmltopdfResult({
        returnCode: 1,
        lastBodyIndex: 0,
        isPatchedQt: false,
        inTest: false,
        stderr: 'boom',
      }),
    ).toEqual({ action: 'warning', message: 'wkhtmltopdf: boom' });
  });

  test('a patched Qt failure is only a warning', () => {
    expect(
      classifyWkhtmltopdfResult({
        returnCode: 1,
        lastBodyIndex: 3,
        isPatchedQt: true,
        inTest: false,
        stderr: 'boom',
      }),
    ).toEqual({ action: 'warning', message: 'wkhtmltopdf: boom' });
  });

  test('multiple documents with unpatched Qt are skipped in tests', () => {
    expect(
      classifyWkhtmltopdfResult({
        returnCode: 1,
        lastBodyIndex: 1,
        isPatchedQt: false,
        inTest: true,
      }),
    ).toEqual({
      action: 'skip',
      message: 'Unable to convert multiple documents via wkhtmltopdf using unpatched QT',
    });
  });

  test('multiple documents with unpatched Qt are an error outside tests', () => {
    expect(
      classifyWkhtmltopdfResult({
        returnCode: 1,
        lastBodyIndex: 1,
        isPatchedQt: false,
        inTest: false,
      }),
    ).toEqual({
      action: 'error',
      message: 'Tried to convert multiple documents in wkhtmltopdf using unpatched QT',
    });
  });

  test('a segfault reports the memory-limit message', () => {
    expect(
      classifyWkhtmltopdfResult({
        returnCode: -11,
        lastBodyIndex: 0,
        isPatchedQt: true,
        inTest: false,
        stderr: 'segfault',
      }),
    ).toEqual({
      action: 'error',
      message:
        'Wkhtmltopdf failed (error code: -11). Memory limit too low or maximum file number of subprocess reached. Message : segfault',
    });
  });

  test('another return code reports the generic message', () => {
    expect(
      classifyWkhtmltopdfResult({
        returnCode: 2,
        lastBodyIndex: 0,
        isPatchedQt: true,
        inTest: false,
        stderr: 'bad',
      }),
    ).toEqual({
      action: 'error',
      message: 'Wkhtmltopdf failed (error code: 2). Message: bad',
    });
  });

  test('empty stderr is named', () => {
    expect(
      classifyWkhtmltopdfResult({
        returnCode: 3,
        lastBodyIndex: 0,
        isPatchedQt: true,
        inTest: false,
        stderr: '',
      }),
    ).toEqual({
      action: 'error',
      message: 'Wkhtmltopdf failed (error code: 3). Message: (no stderr)',
    });
  });

  test('only the last 1000 characters of stderr are kept', () => {
    const stderr = 'a'.repeat(200) + 'b'.repeat(1000);
    expect(
      classifyWkhtmltopdfResult({
        returnCode: 2,
        lastBodyIndex: 0,
        isPatchedQt: true,
        inTest: false,
        stderr,
      }),
    ).toEqual({
      action: 'error',
      message: `Wkhtmltopdf failed (error code: 2). Message: ${'b'.repeat(1000)}`,
    });
  });
});
