import { describe, expect, test } from 'bun:test';

import {
  buildEposJob,
  buildZplJob,
  decidePrintJobs,
  hasPrinterType,
  prepareEposHtml,
  shouldProduceEposJob,
  shouldProduceZplJob,
} from '../index';
import { makePngBytes } from './helpers';

// Odoo 20 source: odoo-old/addons/printer/models/ir_actions_report.py
//   get_print_jobs :40-87
// Odoo test cases: addons/printer/tests/test_get_print_jobs.py
// The Odoo tests exercise the ORM method (qweb render, wkhtmltoimage, env).
// These tests port the branch decisions and payload-shape contracts that the
// Odoo tests assert, without faking the ORM rendering pipeline.

describe('print job selection', () => {
  test('ePOS job built for qweb-pdf report linked to ePOS printer', () => {
    // test_epos_job_built_from_qweb_pdf_report
    const input = {
      reportType: 'qweb-pdf',
      reportName: 'base.ir_module_reference_print',
      printerTypes: ['epos'] as const,
    };
    expect(shouldProduceEposJob(input)).toBe(true);
    expect(shouldProduceZplJob(input)).toBe(false);
    const jobs = decidePrintJobs(input, { renderedEposImage: makePngBytes(100, 200) });
    expect(jobs).toHaveLength(1);
    expect(jobs[0].type).toBe('epos');
    // Payload is base64 of the thermal-formatted ePOS envelope.
    const xml = Buffer.from(jobs[0].report, 'base64').toString('utf-8');
    expect(xml).toContain('<image');
    expect(xml).toContain('<cut type="feed"');
  });

  test('no job without linked ePOS printer', () => {
    // test_no_job_without_linked_epos_printer
    const jobs = decidePrintJobs(
      { reportType: 'qweb-pdf', reportName: 'base.ir_module_reference_print', printerTypes: [] },
      { renderedEposImage: makePngBytes(100, 200) },
    );
    expect(jobs).toEqual([]);
  });

  test('no job when image rendering fails', () => {
    // test_no_job_when_image_rendering_fails (image is None)
    const jobs = decidePrintJobs(
      {
        reportType: 'qweb-pdf',
        reportName: 'base.ir_module_reference_print',
        printerTypes: ['epos'],
      },
      { renderedEposImage: null },
    );
    expect(jobs).toEqual([]);
  });

  test('non-pdf report not rendered as image even with ePOS printer', () => {
    // test_non_pdf_report_not_rendered_as_image_even_with_epos_printer
    const input = {
      reportType: 'qweb-text',
      reportName: 'base.ir_module_reference_print',
      printerTypes: ['epos'] as const,
    };
    expect(shouldProduceEposJob(input)).toBe(false);
    const jobs = decidePrintJobs(input, { renderedEposImage: makePngBytes(100, 200) });
    expect(jobs).toEqual([]);
  });

  test('ZPL job produced for qweb-text report with zpl in name and zpl printer', () => {
    const input = {
      reportType: 'qweb-text',
      reportName: 'my_module.my_zpl_label',
      printerTypes: ['zpl'] as const,
    };
    expect(shouldProduceZplJob(input)).toBe(true);
    const jobs = decidePrintJobs(input, { renderedZplReport: new TextEncoder().encode('^XA^XZ') });
    expect(jobs).toHaveLength(1);
    expect(jobs[0].type).toBe('zpl');
    expect(Buffer.from(jobs[0].report, 'base64').toString('utf-8')).toBe('^XA^XZ');
  });

  test('ZPL job not produced when report name does not contain zpl', () => {
    const input = {
      reportType: 'qweb-text',
      reportName: 'my_module.plain_text',
      printerTypes: ['zpl'] as const,
    };
    expect(shouldProduceZplJob(input)).toBe(false);
  });

  test('ZPL branch takes precedence over ePOS when both predicates somehow match is not possible by type', () => {
    // qweb-text never satisfies ePOS predicate; qweb-pdf never satisfies ZPL predicate.
    expect(
      shouldProduceZplJob({ reportType: 'qweb-pdf', reportName: 'x_zpl', printerTypes: ['zpl'] }),
    ).toBe(false);
    expect(
      shouldProduceEposJob({ reportType: 'qweb-text', reportName: 'x', printerTypes: ['epos'] }),
    ).toBe(false);
  });

  test('hasPrinterType matches by type value', () => {
    expect(hasPrinterType(['zpl', 'epos'], 'epos')).toBe(true);
    expect(hasPrinterType(['zpl'], 'epos')).toBe(false);
  });

  test('buildZplJob base64-encodes rendered bytes', () => {
    const job = buildZplJob(new Uint8Array([65, 66, 67]));
    expect(job).toEqual({ type: 'zpl', report: 'QUJD' });
  });

  test('buildEposJob formats image with no rotation', () => {
    // test_epos_html_rendering_is_not_rotated asserts height preserved.
    const job = buildEposJob(makePngBytes(576, 256));
    const xml = Buffer.from(job.report, 'base64').toString('utf-8');
    expect(xml).toContain('height="256"');
  });
});

describe('prepareEposHtml', () => {
  test('injects a base href for relative URLs', () => {
    // test_epos_html_gets_a_base_href
    const baseUrl = 'http://localhost:8069';
    const html = '<html><head></head><body><img src="/report/barcode/Code128/ABC"/></body></html>';
    const rendered = prepareEposHtml(html, baseUrl);
    expect(rendered).toContain('<head><base href="http://localhost:8069"/>');
  });

  test('injects zoom style for ePOS paper width', () => {
    // test_epos_html_rendering_is_not_rotated checks the zoom style is present.
    const rendered = prepareEposHtml('<html><head></head></html>', 'http://localhost');
    expect(rendered).toContain('<style>html { zoom: ');
    // 576/272
    expect(rendered).toContain(String(576 / 272));
  });

  test('replaces only the first head tag', () => {
    const rendered = prepareEposHtml('<head></head><head></head>', 'http://x');
    expect(rendered.match(/<base href=/g)?.length).toBe(1);
  });
});
