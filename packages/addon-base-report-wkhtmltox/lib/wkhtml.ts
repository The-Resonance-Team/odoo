// Pure ports of the wkhtmltopdf/wkhtmltoimage detection and engine constants.
// Source: odoo-old/addons/base_report_wkhtmltox/
//   models/ir_actions_report.py  WkhtmlInfo :48-56, _wkhtml :58-123,
//                                report_type :130-133, get_pdf_engine_state :147-154
//   __init__.py                  post_init_hook :6-7
// The subprocesses, binary lookup, logging and cache stay with the caller;
// these functions take the already collected outputs as plain values.

import { compareVersions, parseVersion } from './version';

/** The engine name this addon registers. */
export const PDF_ENGINE = 'wkhtmltopdf';

/** `ir.config_parameter` key written by `post_init_hook` (__init__.py:6-7). */
export const PDF_ENGINE_DEFAULT_PARAM = 'report.pdf_engine_default';

/** Value `post_init_hook` stores: the engine becomes the default PDF engine. */
export const PDF_ENGINE_DEFAULT = 'wkhtmltopdf';

/** `ir.config_parameter` key for the wkhtmltopdf javascript delay. */
export const PRINT_DELAY_PARAM = 'report.print_delay';

/** Delay used when `report.print_delay` is unset or zero (:298). */
export const DEFAULT_PRINT_DELAY = 1000;

/**
 * The `report_type` selection the addon adds (:130-133): the new value, its
 * label and what happens to reports using it when it is removed.
 */
export const WKHTMLTOPDF_REPORT_TYPE = {
  value: 'qweb-pdf-wkhtmltopdf',
  label: 'PDF (Wkhtmltopdf)',
  ondelete: 'set qweb-pdf',
} as const;

/** `_wkhtml().state` values (:59-113). */
export type WkhtmlState = 'install' | 'upgrade' | 'ok' | 'workers' | 'broken';

/** `WkhtmlInfo` (:48-56): the detection result. */
export interface WkhtmlInfo {
  readonly state: WkhtmlState;
  readonly dpiZoomRatio: boolean;
  readonly bin: string;
  readonly version: string;
  readonly isPatchedQt: boolean;
  readonly wkhtmltoimageBin: string;
  readonly wkhtmltoimageVersion: readonly string[] | null;
}

/**
 * The impure inputs of `_wkhtml()`: `find_in_path` results, the decoded
 * `--version` outputs, `config['workers']` and the resolved binary paths.
 */
export interface WkhtmlDetectionInput {
  /** `find_in_path('wkhtmltopdf')` succeeded. */
  readonly pdfBinaryFound?: boolean;
  /** Decoded stdout of `wkhtmltopdf --version`; null when it could not run. */
  readonly pdfVersionOutput?: string | null;
  /** `find_in_path('wkhtmltoimage')` succeeded. */
  readonly imageBinaryFound?: boolean;
  /** Decoded stdout of `wkhtmltoimage --version`; null when it could not run. */
  readonly imageVersionOutput?: string | null;
  /** `config['workers']`; a single worker downgrades the state to `workers`. */
  readonly workers?: number;
  readonly binPath?: string;
  readonly imageBinPath?: string;
}

/**
 * `_wkhtml()` (:58-123) without the subprocesses: the PDF state is
 * `install` without a binary, `broken` without a parsable version,
 * `upgrade` below 0.12.0, `ok` from 0.12.0, and `workers` with one worker;
 * 0.12.2 adds the DPI zoom ratio, and a patched Qt is reported from the
 * version banner. The image version is the first numeric part of its output.
 */
export function detectWkhtml(input: WkhtmlDetectionInput = {}): WkhtmlInfo {
  let state: WkhtmlState = 'install';
  const bin = input.binPath ?? 'wkhtmltopdf';
  let version = '';
  let isPatchedQt = false;
  let dpiZoomRatio = false;
  if (input.pdfBinaryFound) {
    const output = input.pdfVersionOutput ?? '';
    version = output;
    isPatchedQt = output.includes('(with patched qt)');
    const match = /[0-9.]+/.exec(output);
    if (match) {
      version = match[0];
      if (compareVersions(parseVersion(version), parseVersion('0.12.0')) < 0) {
        state = 'upgrade';
      } else {
        state = 'ok';
      }
      if (compareVersions(parseVersion(version), parseVersion('0.12.2')) >= 0) {
        dpiZoomRatio = true;
      }
      if (input.workers === 1) {
        state = 'workers';
      }
    } else {
      state = 'broken';
    }
  }
  let wkhtmltoimageVersion: string[] | null = null;
  if (input.imageBinaryFound) {
    const match = /[0-9.]+/.exec(input.imageVersionOutput ?? '');
    if (match) {
      wkhtmltoimageVersion = parseVersion(match[0]);
    }
  }
  return {
    state,
    dpiZoomRatio,
    bin,
    version,
    isPatchedQt,
    wkhtmltoimageBin: input.imageBinPath ?? 'wkhtmltoimage',
    wkhtmltoimageVersion,
  };
}

/**
 * `get_pdf_engine_state` (:147-154): the wkhtmltopdf state, or null for any
 * other engine, where the caller delegates to the super implementation.
 */
export function getPdfEngineState(engineName: string, info: WkhtmlInfo): WkhtmlState | null {
  return engineName === PDF_ENGINE ? info.state : null;
}
