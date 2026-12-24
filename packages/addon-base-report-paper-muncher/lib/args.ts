// Pure ports of the paper-muncher arguments and the report-engine wiring.
// Source: odoo-old/addons/base_report_paper_muncher/models/ir_actions_report.py
//   report_type :23-26
//   get_pdf_engine_state :28-33
//   _run_paper_muncher :35-137 (the argument list)
//   _run_pdf_engine_without_processing :139-164
//   _run_pdf_engine :166-184
// Paperformat recordsets, the session, the env and the subprocess stay with
// the caller; these functions take plain values.

import { PaperMuncherError } from './errors';
import type { PaperMuncherState } from './version';

export const PAPER_MUNCHER_ENGINE = 'paper-muncher';
export const PAPER_MUNCHER_REPORT_TYPE = 'qweb-pdf-paper-muncher';

export interface ReportTypeSelection {
  readonly value: string;
  readonly label: string;
  readonly ondelete: string;
}

/** The `selection_add`/`ondelete` of `report_type` (ir_actions_report.py:23-26). */
export const REPORT_TYPE_SELECTION: ReportTypeSelection = {
  value: PAPER_MUNCHER_REPORT_TYPE,
  label: 'PDF (Paper Muncher)',
  ondelete: 'set default',
};

/** Whether the engine dispatch goes to paper-muncher instead of `super()`. */
export function isPaperMuncherEngine(engineName: string): boolean {
  return engineName === PAPER_MUNCHER_ENGINE;
}

/**
 * `get_pdf_engine_state` (ir_actions_report.py:28-33): the paper-muncher
 * state for its engine, or null to mean "delegate to `super()`".
 */
export function pdfEngineState(
  engineName: string,
  paperMuncherState: PaperMuncherState,
): PaperMuncherState | null {
  return isPaperMuncherEngine(engineName) ? paperMuncherState : null;
}

export interface PaperFormat {
  readonly dpi: number;
  readonly marginTop: number;
  readonly marginBottom: number;
  readonly marginLeft: number;
  readonly marginRight: number;
  readonly orientation?: string | null;
  readonly format?: string | null;
  readonly pageHeight?: number | null;
  readonly pageWidth?: number | null;
}

export type PaperMuncherPaperformatArg = string | number | boolean;

export interface PaperMuncherArgsInput {
  readonly binPath: string;
  readonly bodyCount: number;
  readonly header?: string | null;
  readonly footer?: string | null;
  readonly landscape?: boolean;
  /** `report.get_paperformat()` values; Odoo needs a real paperformat. */
  readonly paperformat: PaperFormat;
  /** `specific_paperformat_args` from the rendered HTML (strings). */
  readonly specificPaperformatArgs?: Readonly<Record<string, PaperMuncherPaperformatArg>> | null;
  /** `os.getenv('ODOO_PAPER_MUNCHER_FEATURE') == '1'`. */
  readonly featureEnabled?: boolean;
}

function specificArg(
  specific: Readonly<Record<string, PaperMuncherPaperformatArg>>,
  key: string,
): PaperMuncherPaperformatArg | undefined {
  return Object.hasOwn(specific, key) ? specific[key] : undefined;
}

// Python's str() of a float: shortest round-trip digits, scientific notation
// below 1e-4 or from 1e16, and a trailing '.0' for integral values.
function formatPythonFloat(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Number.POSITIVE_INFINITY) return 'inf';
  if (value === Number.NEGATIVE_INFINITY) return '-inf';
  if (value === 0) return Object.is(value, -0) ? '-0.0' : '0.0';

  const sign = value < 0 ? '-' : '';
  const { digits, exponent } = decimalDigits(String(Math.abs(value)));
  const leadingExponent = exponent + digits.length - 1;
  if (leadingExponent >= -4 && leadingExponent < 16) {
    return sign + plainNotation(digits, leadingExponent);
  }
  return sign + scientificNotation(digits, leadingExponent);
}

interface DecimalDigits {
  readonly digits: string;
  /** The power of ten of the integer formed by `digits`. */
  readonly exponent: number;
}

function decimalDigits(text: string): DecimalDigits {
  const [mantissa = '', exponentText] = text.toLowerCase().split('e');
  const [integerPart = '', fractionPart = ''] = mantissa.split('.');
  const rawDigits = `${integerPart}${fractionPart}`;
  const firstSignificant = rawDigits.search(/[1-9]/);
  if (firstSignificant === -1) return { digits: '0', exponent: 0 };

  let digits = rawDigits.slice(firstSignificant);
  let trailingZeros = 0;
  while (digits.endsWith('0')) {
    digits = digits.slice(0, -1);
    trailingZeros += 1;
  }
  const exponent =
    (exponentText ? Number.parseInt(exponentText, 10) : 0) + trailingZeros - fractionPart.length;
  return { digits, exponent };
}

function plainNotation(digits: string, exponent: number): string {
  if (exponent < 0) {
    return `0.${'0'.repeat(-exponent - 1)}${digits}`;
  }
  const integerPart = digits.slice(0, exponent + 1).padEnd(exponent + 1, '0');
  const fractionPart = digits.slice(exponent + 1);
  return fractionPart ? `${integerPart}.${fractionPart}` : `${integerPart}.0`;
}

function scientificNotation(digits: string, exponent: number): string {
  const mantissa = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : (digits[0] ?? '');
  const magnitude = Math.abs(exponent).toString().padStart(2, '0');
  return `${mantissa}e${exponent < 0 ? '-' : '+'}${magnitude}`;
}

/**
 * `_run_paper_muncher`'s argument list (ir_actions_report.py:35-137): the
 * document pipes, output pipe, scale, margins, header/footer sizes, optional
 * header/footer, orientation, experimental features and paper size.
 */
export function buildPaperMuncherArgs(input: PaperMuncherArgsInput): string[] {
  const specific = input.specificPaperformatArgs ?? {};
  const paperformat = input.paperformat;

  const dpi = Number(specificArg(specific, 'data-report-dpi') ?? paperformat.dpi);
  if (dpi === 0) {
    throw new PaperMuncherError('float division by zero', 'protocol');
  }

  const args = [
    input.binPath,
    ...Array.from({ length: input.bodyCount }, (_, index) => `pipe:/paper-muncher/${index}.html`),
    '-o',
    'pipe:/paper-muncher/output.pdf',
    '--scale',
    `${formatPythonFloat(76 / dpi)}x`,
    '--margins',
    `0mm ${formatPythonFloat(paperformat.marginRight)}mm 0mm ${formatPythonFloat(paperformat.marginLeft)}mm`,
    '--header-size',
    `${specificSize(specific, 'data-report-margin-top', paperformat.marginTop)}mm`,
    '--footer-size',
    `${specificSize(specific, 'data-report-margin-bottom', paperformat.marginBottom)}mm`,
  ];

  if (input.header) args.push('--header', 'pipe:/paper-muncher/header.html');
  if (input.footer) args.push('--footer', 'pipe:/paper-muncher/footer.html');

  if (input.landscape || specificArg(specific, 'data-report-landscape')) {
    args.push('--orientation', 'landscape');
  } else if (paperformat.orientation) {
    args.push('--orientation', paperformat.orientation.toLowerCase());
  }

  if (input.featureEnabled) args.push('--feature', '*=on');

  if (paperformat.format) {
    if (paperformat.format !== 'custom') {
      args.push('--paper', paperformat.format);
    } else if (paperformat.pageHeight && paperformat.pageWidth) {
      args.push('--width', `${formatPythonFloat(paperformat.pageWidth)}mm`);
      args.push('--height', `${formatPythonFloat(paperformat.pageHeight)}mm`);
    }
  }

  args.push('--debug', 'http-client');
  return args;
}

// Odoo formats a specific HTML argument with str() (a string) but a
// paperformat value with float str().
function specificSize(
  specific: Readonly<Record<string, PaperMuncherPaperformatArg>>,
  key: string,
  fallback: number,
): string {
  const value = specificArg(specific, key);
  return value === undefined ? formatPythonFloat(fallback) : String(value);
}
