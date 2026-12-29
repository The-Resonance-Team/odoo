import { describe, expect, test } from 'bun:test';

import { buildWkhtmltopdfArgs } from '../index';

// Odoo 20 source: odoo-old/addons/base_report_wkhtmltox/models/ir_actions_report.py
//   _build_wkhtmltopdf_args :240-319
// The paperformat recordset is passed as plain values; dpi_zoom_ratio and the
// print delay come from the environment in Odoo and are explicit inputs here.

function sequence(args: string[], expected: string[]): string[] {
  const start = args.indexOf(expected[0]);
  return args.slice(start, start + expected.length);
}

describe('buildWkhtmltopdfArgs', () => {
  test('a bare call has the base flags and the default delay', () => {
    expect(buildWkhtmltopdfArgs()).toEqual([
      '--disable-local-file-access',
      '--quiet',
      '--javascript-delay',
      '1000',
    ]);
  });

  test('the viewport size follows the landscape flag', () => {
    expect(buildWkhtmltopdfArgs({ setViewportSize: true, landscape: false })).toEqual([
      '--disable-local-file-access',
      '--viewport-size',
      '1280x1024',
      '--quiet',
      '--javascript-delay',
      '1000',
    ]);
    expect(buildWkhtmltopdfArgs({ setViewportSize: true, landscape: true })).toEqual([
      '--disable-local-file-access',
      '--viewport-size',
      '1024x1280',
      '--quiet',
      '--javascript-delay',
      '1000',
      '--orientation',
      'landscape',
    ]);
  });

  test('a named paperformat and its values are emitted in order', () => {
    expect(
      buildWkhtmltopdfArgs({
        paperformat: {
          format: 'A4',
          marginTop: 10,
          dpi: 96,
          headerSpacing: 20,
          marginLeft: 5,
          marginBottom: 15,
          marginRight: 7,
          orientation: 'Portrait',
        },
        landscape: false,
      }),
    ).toEqual([
      '--disable-local-file-access',
      '--quiet',
      '--page-size',
      'A4',
      '--margin-top',
      '10.0',
      '--dpi',
      '96',
      '--header-spacing',
      '20',
      '--margin-left',
      '5.0',
      '--margin-bottom',
      '15.0',
      '--margin-right',
      '7.0',
      '--orientation',
      'Portrait',
      '--javascript-delay',
      '1000',
    ]);
  });

  test('a custom format uses millimetre page dimensions', () => {
    expect(
      buildWkhtmltopdfArgs({
        paperformat: { format: 'custom', pageWidth: 210, pageHeight: 297 },
      }),
    ).toEqual([
      '--disable-local-file-access',
      '--quiet',
      '--page-width',
      '210.0mm',
      '--page-height',
      '297.0mm',
      '--margin-top',
      '0.0',
      '--margin-left',
      '0.0',
      '--margin-bottom',
      '0.0',
      '--margin-right',
      '0.0',
      '--javascript-delay',
      '1000',
    ]);
  });

  test('a custom format without both dimensions has no page size', () => {
    expect(buildWkhtmltopdfArgs({ paperformat: { format: 'custom', pageWidth: 210 } })).toEqual([
      '--disable-local-file-access',
      '--quiet',
      '--margin-top',
      '0.0',
      '--margin-left',
      '0.0',
      '--margin-bottom',
      '0.0',
      '--margin-right',
      '0.0',
      '--javascript-delay',
      '1000',
    ]);
  });

  test('the dpi zoom ratio adds the 96/dpi zoom', () => {
    expect(
      sequence(
        buildWkhtmltopdfArgs({
          paperformat: { dpi: 96 },
          dpiZoomRatio: true,
        }),
        ['--dpi', '96', '--zoom', '1.0'],
      ),
    ).toEqual(['--dpi', '96', '--zoom', '1.0']);
    expect(
      sequence(
        buildWkhtmltopdfArgs({
          paperformat: { dpi: 120 },
          dpiZoomRatio: true,
        }),
        ['--dpi', '120', '--zoom', '0.8'],
      ),
    ).toEqual(['--dpi', '120', '--zoom', '0.8']);
  });

  test('a windows dpi of 95 or less is raised to 96', () => {
    const args = buildWkhtmltopdfArgs({
      paperformat: { dpi: 95 },
      windows: true,
      dpiZoomRatio: true,
    });
    expect(sequence(args, ['--dpi', '96', '--zoom', '1.0'])).toEqual([
      '--dpi',
      '96',
      '--zoom',
      '1.0',
    ]);
  });

  test('a windows dpi above 95 is kept', () => {
    const args = buildWkhtmltopdfArgs({ paperformat: { dpi: 300 }, windows: true });
    expect(sequence(args, ['--dpi', '300'])).toEqual(['--dpi', '300']);
  });

  test('specific paperformat arguments override the record values', () => {
    const args = buildWkhtmltopdfArgs({
      paperformat: {
        marginTop: 10,
        marginBottom: 15,
        headerSpacing: 20,
        dpi: 96,
      },
      specificPaperformatArgs: {
        'data-report-margin-top': '3',
        'data-report-margin-bottom': '4',
        'data-report-header-spacing': '9',
        'data-report-dpi': '100',
      },
      dpiZoomRatio: true,
    });
    expect(args).toEqual([
      '--disable-local-file-access',
      '--quiet',
      '--margin-top',
      '3',
      '--dpi',
      '100',
      '--zoom',
      '0.96',
      '--header-spacing',
      '9',
      '--margin-left',
      '0.0',
      '--margin-bottom',
      '4',
      '--margin-right',
      '0.0',
      '--javascript-delay',
      '1000',
    ]);
  });

  test('a specific landscape wins when landscape is undecided', () => {
    const args = buildWkhtmltopdfArgs({
      landscape: null,
      specificPaperformatArgs: { 'data-report-landscape': '1' },
      paperformat: { orientation: 'Portrait' },
      setViewportSize: true,
    });
    expect(args).toEqual([
      '--disable-local-file-access',
      '--viewport-size',
      '1024x1280',
      '--quiet',
      '--margin-top',
      '0.0',
      '--margin-left',
      '0.0',
      '--margin-bottom',
      '0.0',
      '--margin-right',
      '0.0',
      '--javascript-delay',
      '1000',
      '--orientation',
      'landscape',
    ]);
  });

  test('an explicit landscape false is not overridden', () => {
    const args = buildWkhtmltopdfArgs({
      landscape: false,
      specificPaperformatArgs: { 'data-report-landscape': '1' },
      paperformat: { orientation: 'Portrait' },
    });
    expect(args).toContain('--orientation');
    expect(args.slice(-2)).toEqual(['--javascript-delay', '1000']);
    expect(args[args.indexOf('--orientation') + 1]).toBe('Portrait');
  });

  test('header line and smart shrinking flags follow the record', () => {
    const args = buildWkhtmltopdfArgs({
      paperformat: { headerLine: true, disableShrinking: true },
    });
    expect(args).toContain('--header-line');
    expect(args).toContain('--disable-smart-shrinking');
  });

  test('the print delay is used when set and defaults when zero', () => {
    expect(buildWkhtmltopdfArgs({ printDelay: 2500 }).slice(-2)).toEqual([
      '--javascript-delay',
      '2500',
    ]);
    expect(buildWkhtmltopdfArgs({ printDelay: 0 }).slice(-2)).toEqual([
      '--javascript-delay',
      '1000',
    ]);
  });

  test('landscape is repeated at the end as the final orientation', () => {
    expect(
      buildWkhtmltopdfArgs({ paperformat: { orientation: 'Portrait' }, landscape: true }).slice(-2),
    ).toEqual(['--orientation', 'landscape']);
  });
});
