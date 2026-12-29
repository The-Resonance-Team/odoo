// Pure ports of the image-engine decisions.
// Source: odoo-old/addons/base_report_wkhtmltox/models/ir_actions_report.py
//   _run_image_engine :321-363
// The subprocess, the temporary input/output files and reading the produced
// image stay with the caller; these functions decide and describe.

import { compareVersions, parseVersion } from './version';
import { PDF_ENGINE } from './wkhtml';

export const WKHTMLTOIMAGE_MIN_VERSION = '0.12.0';

export const WKHTMLTOIMAGE_REQUIRED_MESSAGE =
  'wkhtmltoimage 0.12.0^ is required in order to render images from html';

/** The fixed arguments of `_run_image_engine` (:333-338). */
export function buildWkhtmltoimageArgs(
  width: number,
  height: number,
  imageFormat = 'jpg',
): string[] {
  return [
    '--disable-local-file-access',
    '--disable-javascript',
    '--quiet',
    '--width',
    String(width),
    '--height',
    String(height),
    '--format',
    imageFormat,
  ];
}

/**
 * The version guard of `_run_image_engine` (:326-328): 0.12.0 or newer is
 * required. Returns the English error message, or null when images can run.
 */
export function checkWkhtmltoimageVersion(version: readonly string[] | null): string | null {
  if (!version || compareVersions(version, parseVersion(WKHTMLTOIMAGE_MIN_VERSION)) < 0) {
    return WKHTMLTOIMAGE_REQUIRED_MESSAGE;
  }
  return null;
}

/**
 * The warning logged for a failed conversion (:352-359): the error code and
 * the last 1000 characters of stderr, or `(empty stderr)`. Null on success.
 */
export function wkhtmltoimageErrorMessage(returnCode: number, stderr: string): string | null {
  if (returnCode === 0) {
    return null;
  }
  const tail = stderr.length > 1000 ? stderr.slice(-1000) : stderr;
  return `Wkhtmltoimage failed (error code: ${returnCode}). Message: ${tail || '(empty stderr)'}`;
}

export type ImageEnginePlan =
  | { readonly action: 'delegate' }
  | { readonly action: 'skip'; readonly results: readonly null[] }
  | { readonly action: 'error'; readonly message: string }
  | { readonly action: 'run'; readonly commandArgs: readonly string[] };

export interface ImageEnginePlanInput {
  readonly engineName: string;
  readonly bodyCount: number;
  readonly width: number;
  readonly height: number;
  readonly imageFormat?: string;
  readonly wkhtmltoimageVersion: readonly string[] | null;
  /** `modules.module.current_test`: no binary runs and every result is null. */
  readonly inTest: boolean;
}

/**
 * The decision tree of `_run_image_engine` (:321-338): another engine is
 * delegated, test mode returns null results, a missing or old binary is an
 * error, otherwise the command arguments are ready.
 */
export function planImageEngineRun(input: ImageEnginePlanInput): ImageEnginePlan {
  if (input.engineName !== PDF_ENGINE) {
    return { action: 'delegate' };
  }
  if (input.inTest) {
    return { action: 'skip', results: Array.from({ length: input.bodyCount }, () => null) };
  }
  const message = checkWkhtmltoimageVersion(input.wkhtmltoimageVersion);
  if (message) {
    return { action: 'error', message };
  }
  return {
    action: 'run',
    commandArgs: buildWkhtmltoimageArgs(input.width, input.height, input.imageFormat),
  };
}
