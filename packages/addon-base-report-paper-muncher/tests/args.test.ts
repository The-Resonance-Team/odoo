import { describe, expect, test } from 'bun:test';

import {
  buildPaperMuncherArgs,
  isPaperMuncherEngine,
  PAPER_MUNCHER_ENGINE,
  pdfEngineState,
  REPORT_TYPE_SELECTION,
  type PaperFormat,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_report_paper_muncher/models/ir_actions_report.py
//   report_type :23-26, get_pdf_engine_state :28-33,
//   _run_paper_muncher :35-137 (argument list :104-137).

const euro: PaperFormat = {
  dpi: 90,
  marginTop: 10,
  marginBottom: 10,
  marginLeft: 10,
  marginRight: 10,
  orientation: 'Portrait',
  format: 'A4',
};

describe('report type and engine decisions', () => {
  test('selection_add and ondelete', () => {
    // ir_actions_report.py:23-26.
    expect(REPORT_TYPE_SELECTION).toEqual({
      value: 'qweb-pdf-paper-muncher',
      label: 'PDF (Paper Muncher)',
      ondelete: 'set default',
    });
  });

  test('the engine name routes the dispatch', () => {
    expect(isPaperMuncherEngine('paper-muncher')).toBe(true);
    expect(isPaperMuncherEngine('wkhtmltopdf')).toBe(false);
    expect(PAPER_MUNCHER_ENGINE).toBe('paper-muncher');
  });

  test('get_pdf_engine_state returns the state only for paper-muncher', () => {
    // :28-33: other engines fall back to super().
    expect(pdfEngineState('paper-muncher', 'ok')).toBe('ok');
    expect(pdfEngineState('paper-muncher', 'install')).toBe('install');
    expect(pdfEngineState('wkhtmltopdf', 'ok')).toBeNull();
  });
});

describe('buildPaperMuncherArgs', () => {
  test('the full argument list for two bodies', () => {
    // :104-137: names, output pipe, scale, margins, sizes, orientation, paper, debug.
    expect(
      buildPaperMuncherArgs({ binPath: '/usr/bin/paper-muncher', bodyCount: 2, paperformat: euro }),
    ).toEqual([
      '/usr/bin/paper-muncher',
      'pipe:/paper-muncher/0.html',
      'pipe:/paper-muncher/1.html',
      '-o',
      'pipe:/paper-muncher/output.pdf',
      '--scale',
      '0.8444444444444444x',
      '--margins',
      '0mm 10.0mm 0mm 10.0mm',
      '--header-size',
      '10.0mm',
      '--footer-size',
      '10.0mm',
      '--orientation',
      'portrait',
      '--paper',
      'A4',
      '--debug',
      'http-client',
    ]);
  });

  test('no body means no document pipes', () => {
    const args = buildPaperMuncherArgs({ binPath: 'pm', bodyCount: 0, paperformat: euro });
    expect(args.slice(0, 3)).toEqual(['pm', '-o', 'pipe:/paper-muncher/output.pdf']);
  });

  test('header and footer add their pipes', () => {
    const args = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      header: '<h/>',
      footer: '<f/>',
      paperformat: euro,
    });
    expect(args).toContain('--header');
    expect(args).toContain('pipe:/paper-muncher/header.html');
    expect(args).toContain('--footer');
    expect(args).toContain('pipe:/paper-muncher/footer.html');
  });

  test('an empty header or footer adds nothing', () => {
    const args = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      header: '',
      footer: '',
      paperformat: euro,
    });
    expect(args).not.toContain('--header');
    expect(args).not.toContain('--footer');
  });

  test('landscape wins over the paperformat orientation', () => {
    const args = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      landscape: true,
      paperformat: euro,
    });
    expect(args.slice(args.indexOf('--orientation'), args.indexOf('--orientation') + 2)).toEqual([
      '--orientation',
      'landscape',
    ]);
  });

  test('data-report-landscape is truthy like Python', () => {
    const args = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      paperformat: euro,
      specificPaperformatArgs: { 'data-report-landscape': '1' },
    });
    expect(args).toContain('landscape');
  });

  test('scale formatting switches to Python scientific notation', () => {
    const tiny = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      paperformat: { ...euro, dpi: 1e-16 },
    });
    expect(tiny[tiny.indexOf('--scale') + 1]).toBe('7.6e+17x');
    const huge = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      paperformat: { ...euro, dpi: 1e20 },
    });
    expect(huge[huge.indexOf('--scale') + 1]).toBe('7.6e-19x');
  });

  test('a specific dpi overrides the paperformat dpi', () => {
    const args = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      paperformat: euro,
      specificPaperformatArgs: { 'data-report-dpi': '96' },
    });
    expect(args[args.indexOf('--scale') + 1]).toBe('0.7916666666666666x');
  });

  test('specific margins stay strings while paperformat margins are floats', () => {
    const args = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      paperformat: { ...euro, marginRight: 7.5, marginLeft: 12 },
      specificPaperformatArgs: { 'data-report-margin-top': '5', 'data-report-margin-bottom': 4.5 },
    });
    expect(args[args.indexOf('--margins') + 1]).toBe('0mm 7.5mm 0mm 12.0mm');
    // Odoo interpolates the specific value with str(): '5mm', and 4.5 as 4.5mm.
    expect(args[args.indexOf('--header-size') + 1]).toBe('5mm');
    expect(args[args.indexOf('--footer-size') + 1]).toBe('4.5mm');
  });

  test('a custom format uses width and height', () => {
    const args = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      paperformat: { ...euro, format: 'custom', pageWidth: 100, pageHeight: 200 },
    });
    expect(args.slice(args.indexOf('--width'), args.indexOf('--width') + 4)).toEqual([
      '--width',
      '100.0mm',
      '--height',
      '200.0mm',
    ]);
  });

  test('a custom format without dimensions adds no paper arguments', () => {
    const args = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      paperformat: { ...euro, format: 'custom' },
    });
    expect(args).not.toContain('--paper');
    expect(args).not.toContain('--width');
  });

  test('no format adds no paper arguments', () => {
    const args = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      paperformat: { ...euro, format: null },
    });
    expect(args).not.toContain('--paper');
  });

  test('the feature flag activates all features', () => {
    // :132: ODOO_PAPER_MUNCHER_FEATURE == '1'.
    const args = buildPaperMuncherArgs({
      binPath: 'pm',
      bodyCount: 1,
      paperformat: euro,
      featureEnabled: true,
    });
    expect(args.slice(args.indexOf('--feature'), args.indexOf('--feature') + 2)).toEqual([
      '--feature',
      '*=on',
    ]);
    expect(buildPaperMuncherArgs({ binPath: 'pm', bodyCount: 1, paperformat: euro })).not.toContain(
      '--feature',
    );
  });

  test('a zero dpi fails the division like Python', () => {
    expect(() =>
      buildPaperMuncherArgs({ binPath: 'pm', bodyCount: 1, paperformat: { ...euro, dpi: 0 } }),
    ).toThrow('float division by zero');
  });
});
