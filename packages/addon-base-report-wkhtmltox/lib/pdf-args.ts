// Pure port of `_build_wkhtmltopdf_args`.
// Source: odoo-old/addons/base_report_wkhtmltox/models/ir_actions_report.py:240-319.
// The paperformat record is passed as plain values (`PaperformatValues`), and
// the two environment reads of the original are explicit inputs: the binary's
// DPI zoom ratio (`_wkhtml().dpi_zoom_ratio`) and `report.print_delay`.

import { DEFAULT_PRINT_DELAY } from './wkhtml';

/**
 * The `report.paperformat` values the arguments use (:250-311). Page sizes and
 * margins are floats in Odoo, `dpi` and `headerSpacing` integers, `format` and
 * `orientation` selections.
 */
export interface PaperformatValues {
  readonly format?: string | null;
  readonly pageHeight?: number | null;
  readonly pageWidth?: number | null;
  readonly marginTop?: number | null;
  readonly dpi?: number | null;
  readonly headerSpacing?: number | null;
  readonly marginLeft?: number | null;
  readonly marginBottom?: number | null;
  readonly marginRight?: number | null;
  readonly orientation?: string | null;
  readonly headerLine?: boolean;
  readonly disableShrinking?: boolean;
}

export interface BuildWkhtmltopdfArgsOptions {
  readonly paperformat?: PaperformatValues | null;
  /**
   * The `landscape` argument. Null means "not decided": a non-empty
   * `data-report-landscape` then wins, as in Odoo's truthiness check.
   */
  readonly landscape?: boolean | null;
  /** `data-report-*` attributes of the report's root HTML tag. */
  readonly specificPaperformatArgs?: Readonly<Record<string, string>> | null;
  /** Force a 1024x1280 (landscape) or 1280x1024 viewport. */
  readonly setViewportSize?: boolean;
  /** `_wkhtml().dpi_zoom_ratio`; adds `--zoom 96/dpi` next to `--dpi`. */
  readonly dpiZoomRatio?: boolean;
  /** `report.print_delay`; zero or null falls back to 1000. */
  readonly printDelay?: number | null;
  /** `os.name == 'nt'`: a DPI of 95 or less becomes 96 (:286-288). */
  readonly windows?: boolean;
}

// Python str() of an Odoo Float field keeps a trailing ".0"; an Integer field
// does not. The two helpers keep that distinction visible at each call site.
function formatFloat(value: number): string {
  return Number.isInteger(value) ? `${value}.0` : String(value);
}

function formatInt(value: number): string {
  return String(Math.trunc(value));
}

/**
 * `_build_wkhtmltopdf_args` (:240-319): the wkhtmltopdf command arguments for
 * one paperformat. Order matters and follows the original.
 */
export function buildWkhtmltopdfArgs(options: BuildWkhtmltopdfArgsOptions = {}): string[] {
  const specific = options.specificPaperformatArgs ?? null;
  const landscape = options.landscape ?? null;
  const effectiveLandscape =
    landscape === null ? Boolean(specific?.['data-report-landscape']) : landscape;

  const commandArgs = ['--disable-local-file-access'];
  if (options.setViewportSize) {
    commandArgs.push('--viewport-size', effectiveLandscape ? '1024x1280' : '1280x1024');
  }
  commandArgs.push('--quiet');

  const paperformat = options.paperformat ?? null;
  if (paperformat) {
    if (paperformat.format && paperformat.format !== 'custom') {
      commandArgs.push('--page-size', paperformat.format);
    }
    if (paperformat.pageHeight && paperformat.pageWidth && paperformat.format === 'custom') {
      commandArgs.push('--page-width', `${formatFloat(paperformat.pageWidth)}mm`);
      commandArgs.push('--page-height', `${formatFloat(paperformat.pageHeight)}mm`);
    }
    if (specific && 'data-report-margin-top' in specific) {
      commandArgs.push('--margin-top', specific['data-report-margin-top']);
    } else {
      commandArgs.push('--margin-top', formatFloat(paperformat.marginTop ?? 0));
    }

    let dpi: number | null = null;
    if (specific?.['data-report-dpi']) {
      dpi = Number.parseInt(specific['data-report-dpi'], 10);
    } else if (paperformat.dpi) {
      if (options.windows && Math.trunc(paperformat.dpi) <= 95) {
        dpi = 96;
      } else {
        dpi = paperformat.dpi;
      }
    }
    if (dpi) {
      commandArgs.push('--dpi', formatInt(dpi));
      if (options.dpiZoomRatio) {
        commandArgs.push('--zoom', formatFloat(96 / dpi));
      }
    }

    if (specific && 'data-report-header-spacing' in specific) {
      commandArgs.push('--header-spacing', specific['data-report-header-spacing']);
    } else if (paperformat.headerSpacing) {
      commandArgs.push('--header-spacing', formatInt(paperformat.headerSpacing));
    }

    commandArgs.push('--margin-left', formatFloat(paperformat.marginLeft ?? 0));
    if (specific && 'data-report-margin-bottom' in specific) {
      commandArgs.push('--margin-bottom', specific['data-report-margin-bottom']);
    } else {
      commandArgs.push('--margin-bottom', formatFloat(paperformat.marginBottom ?? 0));
    }
    commandArgs.push('--margin-right', formatFloat(paperformat.marginRight ?? 0));
    if (!effectiveLandscape && paperformat.orientation) {
      commandArgs.push('--orientation', paperformat.orientation);
    }
    if (paperformat.headerLine) {
      commandArgs.push('--header-line');
    }
    if (paperformat.disableShrinking) {
      commandArgs.push('--disable-smart-shrinking');
    }
  }

  // Add extra time to allow the page to render (:296-298).
  const delay = options.printDelay || DEFAULT_PRINT_DELAY;
  commandArgs.push('--javascript-delay', formatInt(delay));

  if (effectiveLandscape) {
    commandArgs.push('--orientation', 'landscape');
  }
  return commandArgs;
}
