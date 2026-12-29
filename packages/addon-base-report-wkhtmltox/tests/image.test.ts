import { describe, expect, test } from 'bun:test';

import {
  buildWkhtmltoimageArgs,
  checkWkhtmltoimageVersion,
  planImageEngineRun,
  parseVersion,
  WKHTMLTOIMAGE_REQUIRED_MESSAGE,
  wkhtmltoimageErrorMessage,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_report_wkhtmltox/models/ir_actions_report.py
//   _run_image_engine :321-363

describe('buildWkhtmltoimageArgs', () => {
  test('the fixed flags with jpg by default', () => {
    expect(buildWkhtmltoimageArgs(800, 600)).toEqual([
      '--disable-local-file-access',
      '--disable-javascript',
      '--quiet',
      '--width',
      '800',
      '--height',
      '600',
      '--format',
      'jpg',
    ]);
  });

  test('the image format is configurable', () => {
    expect(buildWkhtmltoimageArgs(10, 20, 'png').slice(-2)).toEqual(['--format', 'png']);
  });
});

describe('checkWkhtmltoimageVersion', () => {
  test('a missing binary is an error', () => {
    expect(checkWkhtmltoimageVersion(null)).toBe(WKHTMLTOIMAGE_REQUIRED_MESSAGE);
  });

  test('a version below 0.12.0 is an error', () => {
    expect(checkWkhtmltoimageVersion(parseVersion('0.11.0'))).toBe(WKHTMLTOIMAGE_REQUIRED_MESSAGE);
  });

  test('0.12.0 and above are accepted', () => {
    expect(checkWkhtmltoimageVersion(parseVersion('0.12.0'))).toBeNull();
    expect(checkWkhtmltoimageVersion(parseVersion('0.12.6'))).toBeNull();
  });
});

describe('wkhtmltoimageErrorMessage', () => {
  test('a successful run has no message', () => {
    expect(wkhtmltoimageErrorMessage(0, '')).toBeNull();
  });

  test('a failure carries the error code and stderr', () => {
    expect(wkhtmltoimageErrorMessage(1, 'boom')).toBe(
      'Wkhtmltoimage failed (error code: 1). Message: boom',
    );
  });

  test('empty stderr is named', () => {
    expect(wkhtmltoimageErrorMessage(2, '')).toBe(
      'Wkhtmltoimage failed (error code: 2). Message: (empty stderr)',
    );
  });

  test('only the last 1000 characters of stderr are kept', () => {
    const stderr = 'a'.repeat(200) + 'b'.repeat(1000);
    expect(wkhtmltoimageErrorMessage(1, stderr)).toBe(
      `Wkhtmltoimage failed (error code: 1). Message: ${'b'.repeat(1000)}`,
    );
  });
});

describe('planImageEngineRun', () => {
  test('another engine is delegated', () => {
    expect(
      planImageEngineRun({
        engineName: 'qweb-pdf',
        bodyCount: 1,
        width: 10,
        height: 10,
        wkhtmltoimageVersion: parseVersion('0.12.6'),
        inTest: false,
      }),
    ).toEqual({ action: 'delegate' });
  });

  test('test mode returns one null per body without running', () => {
    expect(
      planImageEngineRun({
        engineName: 'wkhtmltopdf',
        bodyCount: 3,
        width: 10,
        height: 10,
        wkhtmltoimageVersion: parseVersion('0.12.6'),
        inTest: true,
      }),
    ).toEqual({ action: 'skip', results: [null, null, null] });
  });

  test('a missing binary is an error', () => {
    expect(
      planImageEngineRun({
        engineName: 'wkhtmltopdf',
        bodyCount: 1,
        width: 10,
        height: 10,
        wkhtmltoimageVersion: null,
        inTest: false,
      }),
    ).toEqual({ action: 'error', message: WKHTMLTOIMAGE_REQUIRED_MESSAGE });
  });

  test('a ready binary gets the command arguments', () => {
    expect(
      planImageEngineRun({
        engineName: 'wkhtmltopdf',
        bodyCount: 1,
        width: 10,
        height: 20,
        imageFormat: 'png',
        wkhtmltoimageVersion: parseVersion('0.12.6'),
        inTest: false,
      }),
    ).toEqual({ action: 'run', commandArgs: buildWkhtmltoimageArgs(10, 20, 'png') });
  });
});
