// Exoneration constraints of account.tax in l10n_it.

/** Odoo's first failure is a ValidationError, the second a UserError. */
export type ItExonerationIssueKind = 'validation' | 'user';

export type ItExonerationIssueCode =
  | 'zero_tax_requires_exoneration'
  | 'split_payment_incompatible_with_n6';

export interface ItExonerationIssue {
  readonly kind: ItExonerationIssueKind;
  readonly code: ItExonerationIssueCode;
  /** Odoo's English source message, untranslated. */
  readonly message: string;
}

export interface ItExonerationInput {
  /** tax.country_id.code; only 'IT' is checked by l10n_it. */
  readonly countryCode: string | null;
  readonly amountType: string;
  /** Exact decimal text or number, e.g. '0.0' or 22. */
  readonly amount: string | number;
  readonly exemptReason: string | null;
  /** tax.invoice_legal_notes, raw HTML. */
  readonly invoiceLegalNotesHtml: string | null;
  /** Result of the split-payment decision for this tax. */
  readonly isSplitPayment: boolean;
}

const ZERO_TAX_MESSAGE =
  'If the tax amount is 0%, you must enter the exoneration code and the related legal notes.';
const N6_SPLIT_PAYMENT_MESSAGE = "Split Payment is not compatible with exoneration of kind 'N6'";

/**
 * The checks of _l10n_it_edi_check_exoneration_with_no_tax
 * (addons/l10n_it/models/account_tax.py:37-48), as a list instead of raises.
 * A tax outside Italy has no issue. A percent tax whose amount is exactly 0
 * needs both an exoneration code and legal notes with visible text. The
 * split-payment check compares the code exactly with 'N6': the declared
 * selection has N6.1..N6.9 but no 'N6', so only data outside the selection
 * triggers it. Odoo raises the first issue in this order.
 */
export function itExonerationIssues(input: ItExonerationInput): readonly ItExonerationIssue[] {
  if (input.countryCode !== 'IT') return [];
  const issues: ItExonerationIssue[] = [];
  const amount = typeof input.amount === 'number' ? input.amount : Number(input.amount);
  const hasLegalNotes = htmlToPlainText(input.invoiceLegalNotesHtml).length > 0;
  if (
    input.amountType === 'percent' &&
    amount === 0 &&
    !(input.exemptReason !== null && input.exemptReason !== '' && hasLegalNotes)
  ) {
    issues.push({
      kind: 'validation',
      code: 'zero_tax_requires_exoneration',
      message: ZERO_TAX_MESSAGE,
    });
  }
  if (input.exemptReason === 'N6' && input.isSplitPayment) {
    issues.push({
      kind: 'user',
      code: 'split_payment_incompatible_with_n6',
      message: N6_SPLIT_PAYMENT_MESSAGE,
    });
  }
  return issues;
}

/**
 * Minimal html2plaintext (odoo/tools/mail.py:617-695): drop comments and
 * script/style bodies, turn block closings and <br> into line breaks, strip
 * remaining tags, decode entities and trim. Odoo also appends references for
 * links and images; that edge is not reproduced.
 */
function htmlToPlainText(html: string | null): string {
  if (html === null || html.trim() === '') return '';
  const text = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr|td|th)>/gi, '\n')
    .replace(/<[^>]*>/g, ' ');
  return decodeEntities(text)
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#([0-9]+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&nbsp;/g, '\u00a0')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}
