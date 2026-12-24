// Constants, selection maps and small computes of Odoo 20's snailmail.letter.
// Source: odoo-old/addons/snailmail/models/snailmail_letter.py (pinned
// 67611077d3ee):
// - module constants                        :20-35
// - field defaults and selections           :41-80
// - _compute_display_name                    :82-88
// - _compute_reference                       :90-93
// - create address snapshot                  :96-131
// - _count_pages_pdf                         :196-203
// - _get_webhook_path                        :205-206
// - _get_or_create_webhook_signing_key        :208-215
// - _is_valid_address                        :493-497
// - _get_cover_address_split                 :499-512
// The ORM writes, the attachment rendering and the IAP calls stay in the caller.

export const DEFAULT_ENDPOINT = 'https://iap-snailmail.odoo.com';
export const PRINT_ENDPOINT = '/iap/snailmail/1/print';
export const DEFAULT_TIMEOUT = 30;
export const WEBHOOK_SIGNING_KEY_PARAM = 'snailmail.webhook_signing_key';
export const WEBHOOK_PATH = '/webhook/snailmail/1';
/** secrets.token_hex(16): 16 random bytes, rendered as 32 hex characters (:214). */
export const WEBHOOK_SIGNING_KEY_BYTES = 16;

/** Error codes of the error_code selection (snailmail_letter.py:25-35, :66). */
export const ERROR_CODES = [
  'MISSING_REQUIRED_FIELDS',
  'CREDIT_ERROR',
  'TRIAL_ERROR',
  'NO_PRICE_AVAILABLE',
  'FORMAT_ERROR',
  'UNKNOWN_ERROR',
  'ATTACHMENT_ERROR',
  'LETTER_UNDELIVERABLE',
] as const;

export type SnailmailErrorCode = (typeof ERROR_CODES)[number];

/** The state selection in source order (snailmail_letter.py:55-65); default pending. */
export const LETTER_STATE_SELECTION = [
  ['pending', 'In Queue'],
  ['process', 'Processing'],
  ['sent', 'Sent'],
  ['error', 'Error'],
  ['canceled', 'Cancelled'],
] as const;

export type LetterState = (typeof LETTER_STATE_SELECTION)[number][0];

export const DEFAULT_LETTER_STATE: LetterState = 'pending';

/** res.company defaults the letter fields copy (res_company.py:10-12). */
export const SNAILMAIL_COMPANY_DEFAULTS = {
  color: true,
  cover: false,
  duplex: false,
} as const;

export interface LetterDisplayNameValues {
  /** ir.attachment.name of attachment_id; null when there is no attachment. */
  readonly attachmentName?: string | null;
  /** res.partner.name of partner_id. */
  readonly partnerName: string;
}

/** _compute_display_name (snailmail_letter.py:82-88). */
export function computeLetterDisplayName(values: LetterDisplayNameValues): string {
  return values.attachmentName
    ? `${values.attachmentName} - ${values.partnerName}`
    : values.partnerName;
}

/** _compute_reference (snailmail_letter.py:90-93): "model,res_id". */
export function computeLetterReference(model: string, resId: number | bigint): string {
  return `${model},${resId}`;
}

// _count_pages_pdf (snailmail_letter.py:196-203) scans the raw PDF bytes for
// "/Count <n>" and keeps the last match; it is a heuristic, not a PDF parse.
const PDF_PAGE_COUNT_REGEX = /\/Count\s+(\d+)/g;

export function countPdfPages(binPdf: string | Uint8Array): number {
  const pdfText = typeof binPdf === 'string' ? binPdf : new TextDecoder('latin1').decode(binPdf);
  let pages = 0;
  for (const match of pdfText.matchAll(PDF_PAGE_COUNT_REGEX)) {
    pages = Number.parseInt(match[1], 10);
  }
  return pages;
}

/** A res.partner row reduced to the address fields the letter snapshots. */
export interface PartnerAddressRecord {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly stateId?: number | bigint | null;
  readonly countryId?: number | bigint | null;
}

/** A snailmail.letter address row. */
export interface LetterAddressSnapshot {
  readonly street: string | null;
  readonly street2: string | null;
  readonly zip: string | null;
  readonly city: string | null;
  readonly stateId: number | bigint | null;
  readonly countryId: number | bigint | null;
}

/**
 * create (snailmail_letter.py:105-115): the letter snapshots the partner's
 * address when it is created. The message_post and the create are the
 * caller's.
 */
export function buildLetterAddressSnapshot(partner: PartnerAddressRecord): LetterAddressSnapshot {
  return {
    street: partner.street ?? null,
    street2: partner.street2 ?? null,
    zip: partner.zip ?? null,
    city: partner.city ?? null,
    stateId: partner.stateId ?? null,
    countryId: partner.countryId ?? null,
  };
}

export interface LetterNotificationInput {
  /** mail.message.author_id.id of the letter's message; null is Odoo False. */
  readonly authorId: number | bigint | null;
  readonly mailMessageId: number | bigint;
  readonly resPartnerId: number | bigint;
  readonly letterId: number | bigint;
}

/** The mail.notification values planned by create (snailmail_letter.py:117-130). */
export interface LetterNotificationValues {
  readonly authorId: number | bigint | null;
  readonly mailMessageId: number | bigint;
  readonly resPartnerId: number | bigint;
  readonly notificationType: 'snail';
  readonly letterId: number | bigint;
  readonly isRead: true;
  readonly notificationStatus: 'ready';
}

export function planLetterNotification(input: LetterNotificationInput): LetterNotificationValues {
  return {
    authorId: input.authorId,
    mailMessageId: input.mailMessageId,
    resPartnerId: input.resPartnerId,
    notificationType: 'snail',
    letterId: input.letterId,
    isRead: true,
    notificationStatus: 'ready',
  };
}

/** The address fields _is_valid_address requires (snailmail_letter.py:496). */
export const LETTER_REQUIRED_ADDRESS_FIELDS = ['street', 'city', 'zip', 'country_id'] as const;

export interface LetterAddressCompleteness {
  readonly street?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly countryId?: number | bigint | null;
}

/** _is_valid_address (snailmail_letter.py:493-497): every required field set. */
export function isLetterAddressComplete(address: LetterAddressCompleteness): boolean {
  return Boolean(address.street && address.city && address.zip && address.countryId);
}

export interface CoverAddressValues {
  readonly countryCode?: string | null;
  /**
   * partner display_name with the context the source uses: show_address for
   * the generic branch, plain lang='en_US' for Germany.
   */
  readonly partnerDisplayName: string;
  readonly partnerName?: string | null;
  readonly partnerParentName?: string | null;
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  /** country.with_context(lang='en_US').name; null without a country. */
  readonly countryName?: string | null;
}

/**
 * _get_cover_address_split (snailmail_letter.py:499-512): Germany builds its
 * own lines, both street lines joined by " // ", then zip/city and country;
 * every other country uses the show_address display name split on newlines.
 */
export function computeCoverAddressSplit(values: CoverAddressValues): string[] {
  if (values.countryCode === 'DE') {
    const addressLines = [
      [values.street, values.street2].filter(Boolean).join(' // '),
      [values.zip, values.city].filter(Boolean).join(' '),
      values.countryName ?? '',
    ];
    return [values.partnerDisplayName, ...addressLines.filter((line) => line)];
  }
  return values.partnerDisplayName.split('\n');
}

export interface CoverAddress {
  readonly lines: string[];
  /** The address as appended to the cover page, lines joined by "<br/>". */
  readonly html: string;
}

/**
 * The address part of _append_cover_page (snailmail_letter.py:516-519): the
 * first line is the partner name, else its parent's, else the display line.
 * Drawing the PDF page is not ported.
 */
export function computeCoverAddress(values: CoverAddressValues): CoverAddress {
  const lines = computeCoverAddressSplit(values);
  lines[0] = values.partnerName || values.partnerParentName || lines[0];
  return { lines, html: lines.join('<br/>') };
}
