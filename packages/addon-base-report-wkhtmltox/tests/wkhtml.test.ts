import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PRINT_DELAY,
  detectWkhtml,
  getPdfEngineState,
  PDF_ENGINE,
  PDF_ENGINE_DEFAULT,
  PDF_ENGINE_DEFAULT_PARAM,
  PRINT_DELAY_PARAM,
  WKHTMLTOPDF_REPORT_TYPE,
  parseVersion,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_report_wkhtmltox/models/ir_actions_report.py
//   WkhtmlInfo :48-56, _wkhtml :58-123, report_type :130-133,
//   get_pdf_engine_state :147-154; __init__.py post_init_hook :6-7.

describe('detectWkhtml', () => {
  test('a missing pdf binary leaves the install state', () => {
    const info = detectWkhtml({ pdfBinaryFound: false });
    expect(info.state).toBe('install');
    expect(info.version).toBe('');
    expect(info.isPatchedQt).toBe(false);
    expect(info.dpiZoomRatio).toBe(false);
    expect(info.wkhtmltoimageVersion).toBeNull();
  });

  test('a patched Qt 0.12.6.1 binary is ok and enables the dpi zoom ratio', () => {
    const info = detectWkhtml({
      pdfBinaryFound: true,
      pdfVersionOutput: 'wkhtmltopdf 0.12.6.1 (with patched qt)',
      workers: 4,
    });
    expect(info.state).toBe('ok');
    expect(info.version).toBe('0.12.6.1');
    expect(info.isPatchedQt).toBe(true);
    expect(info.dpiZoomRatio).toBe(true);
  });

  test('a version below 0.12.0 needs an upgrade', () => {
    expect(
      detectWkhtml({ pdfBinaryFound: true, pdfVersionOutput: 'wkhtmltopdf 0.11.0 rc1', workers: 4 })
        .state,
    ).toBe('upgrade');
  });

  test('0.12.0 is ok but has no dpi zoom ratio', () => {
    const info = detectWkhtml({
      pdfBinaryFound: true,
      pdfVersionOutput: 'wkhtmltopdf 0.12.0',
      workers: 4,
    });
    expect(info.state).toBe('ok');
    expect(info.dpiZoomRatio).toBe(false);
  });

  test('0.12.2 enables the dpi zoom ratio', () => {
    expect(
      detectWkhtml({ pdfBinaryFound: true, pdfVersionOutput: 'wkhtmltopdf 0.12.2', workers: 4 })
        .dpiZoomRatio,
    ).toBe(true);
  });

  test('a single worker downgrades an otherwise ok binary', () => {
    expect(
      detectWkhtml({ pdfBinaryFound: true, pdfVersionOutput: 'wkhtmltopdf 0.12.6', workers: 1 })
        .state,
    ).toBe('workers');
  });

  test('an unparsable version is broken', () => {
    expect(
      detectWkhtml({ pdfBinaryFound: true, pdfVersionOutput: 'wkhtmltopdf: error', workers: 4 })
        .state,
    ).toBe('broken');
  });

  test('the image version is the parsed first numeric part', () => {
    const info = detectWkhtml({
      pdfBinaryFound: false,
      imageBinaryFound: true,
      imageVersionOutput: 'wkhtmltoimage 0.12.6 (with patched qt)',
    });
    expect(info.wkhtmltoimageVersion).toEqual(parseVersion('0.12.6'));
  });

  test('an unparsable image version stays null', () => {
    expect(
      detectWkhtml({ imageBinaryFound: true, imageVersionOutput: 'wkhtmltoimage: error' })
        .wkhtmltoimageVersion,
    ).toBeNull();
  });

  test('binary paths are passed through with command defaults', () => {
    const info = detectWkhtml({
      binPath: '/usr/bin/wkhtmltopdf',
      imageBinPath: '/usr/bin/wkhtmltoimage',
    });
    expect(info.bin).toBe('/usr/bin/wkhtmltopdf');
    expect(info.wkhtmltoimageBin).toBe('/usr/bin/wkhtmltoimage');
    expect(detectWkhtml().bin).toBe('wkhtmltopdf');
    expect(detectWkhtml().wkhtmltoimageBin).toBe('wkhtmltoimage');
  });
});

describe('getPdfEngineState', () => {
  const info = detectWkhtml({
    pdfBinaryFound: true,
    pdfVersionOutput: 'wkhtmltopdf 0.12.6',
    workers: 4,
  });

  test('the wkhtmltopdf engine reports its state', () => {
    expect(getPdfEngineState(PDF_ENGINE, info)).toBe('ok');
  });

  test('another engine is delegated to the super implementation', () => {
    expect(getPdfEngineState('qweb-pdf', info)).toBeNull();
  });
});

describe('engine constants', () => {
  test('the report type selection adds the wkhtmltopdf value', () => {
    expect(WKHTMLTOPDF_REPORT_TYPE).toEqual({
      value: 'qweb-pdf-wkhtmltopdf',
      label: 'PDF (Wkhtmltopdf)',
      ondelete: 'set qweb-pdf',
    });
  });

  test('the post_init default engine is wkhtmltopdf', () => {
    expect(PDF_ENGINE_DEFAULT).toBe('wkhtmltopdf');
    expect(PDF_ENGINE).toBe('wkhtmltopdf');
    expect(PDF_ENGINE_DEFAULT_PARAM).toBe('report.pdf_engine_default');
  });

  test('the print delay parameter and default', () => {
    expect(PRINT_DELAY_PARAM).toBe('report.print_delay');
    expect(DEFAULT_PRINT_DELAY).toBe(1000);
  });
});
