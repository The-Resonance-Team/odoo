// Pure port of the wkhtmltopdf return-code decision.
// Source: odoo-old/addons/base_report_wkhtmltox/models/ir_actions_report.py
//   _run_pdf_engine_without_processing :461-489
// Running the binary, the temporary files, the cookie jar and reading the
// produced PDF stay with the caller; this function classifies the result.

export type WkhtmltopdfOutcome =
  | { readonly action: 'ok' }
  | { readonly action: 'skip'; readonly message: string }
  | { readonly action: 'warning'; readonly message: string }
  | { readonly action: 'error'; readonly message: string };

export interface WkhtmltopdfResultInput {
  readonly returnCode: number;
  /** Index of the last body written; 0 means a single body (:463). */
  readonly lastBodyIndex: number;
  readonly isPatchedQt: boolean;
  /** `modules.module.current_test`: an unpatched multi-body run is skipped. */
  readonly inTest: boolean;
  readonly stderr?: string | null;
}

/**
 * The `match process.returncode` of `_run_pdf_engine_without_processing`
 * (:461-489): success, an unpatched-Qt multi-body failure (skipped in tests,
 * an error otherwise), a plain warning, the memory-limit error and the
 * generic error, with the English messages and the 1000-character stderr tail.
 */
export function classifyWkhtmltopdfResult(input: WkhtmltopdfResultInput): WkhtmltopdfOutcome {
  const stderr = input.stderr || '(no stderr)';
  const tail = stderr.length > 1000 ? stderr.slice(-1000) : stderr;
  if (input.returnCode === 0) {
    return { action: 'ok' };
  }
  if (input.returnCode === 1 && input.lastBodyIndex && !input.isPatchedQt) {
    if (input.inTest) {
      return {
        action: 'skip',
        message: 'Unable to convert multiple documents via wkhtmltopdf using unpatched QT',
      };
    }
    return {
      action: 'error',
      message: 'Tried to convert multiple documents in wkhtmltopdf using unpatched QT',
    };
  }
  if (input.returnCode === 1) {
    return { action: 'warning', message: `wkhtmltopdf: ${stderr}` };
  }
  if (input.returnCode === -11) {
    return {
      action: 'error',
      message: `Wkhtmltopdf failed (error code: -11). Memory limit too low or maximum file number of subprocess reached. Message : ${tail}`,
    };
  }
  return {
    action: 'error',
    message: `Wkhtmltopdf failed (error code: ${input.returnCode}). Message: ${tail}`,
  };
}
