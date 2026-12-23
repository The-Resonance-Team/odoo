import { etaReceiptSignatures, type EtaReceipt } from './receipt';

export interface EtaReceiptSubmission {
  readonly body: {
    readonly receipts: readonly EtaReceipt[];
    readonly signatures: ReturnType<typeof etaReceiptSignatures>;
  };
  readonly header: {
    readonly 'Content-Type': 'application/json';
    readonly Authorization: string;
  };
}

/**
 * `pos.order._l10n_eg_edi_pos_build_receipt_request`
 * (l10n_eg_edi_pos/models/pos_order.py:111-122): the receipts array with the
 * placeholder signatures, and a bearer authorization header. Odoo serializes
 * the body with `json.dumps(ensure_ascii=False)`; here it stays a plain value
 * for the transport to serialize.
 */
export function buildEtaReceiptSubmission(
  payload: EtaReceipt,
  token: string,
): EtaReceiptSubmission {
  return {
    body: { receipts: [payload], signatures: etaReceiptSignatures() },
    header: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  };
}

export interface EtaEnvelope {
  readonly request: EtaReceipt;
  readonly response: Record<string, unknown>;
}

/**
 * `pos.order._l10n_eg_edi_pos_send` envelope
 * (l10n_eg_edi_pos/models/pos_order.py:95-97): the request and the parsed ETA
 * response are stored together on the order's JSON document, on every send,
 * including transport errors.
 */
export function buildEtaEnvelope(
  request: EtaReceipt,
  response: Record<string, unknown>,
): EtaEnvelope {
  return { request, response };
}

/**
 * `pos.order._l10n_eg_edi_pos_get_json_attachment_name`
 * (l10n_eg_edi_pos/models/pos_order.py:165-166): slashes in the order name are
 * replaced so the name is safe as an attachment filename.
 */
export function etaJsonAttachmentName(orderName: string): string {
  return `ereceipt_${orderName.replaceAll('/', '_')}.json`;
}

/** `urllib.parse.quote_plus`, the default `urlencode` encoder: `~` stays, the others percent-encode. */
function pythonQuotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

/** `urllib.parse.urlencode` over string pairs: insertion order, `=` and `&`. */
export function pythonUrlencode(entries: readonly (readonly [string, string])[]): string {
  return entries
    .map(([key, value]) => `${pythonQuotePlus(key)}=${pythonQuotePlus(value)}`)
    .join('&');
}

export interface EtaJsonDownloadInput {
  readonly model: string;
  readonly id: number;
  readonly orderName: string;
  readonly hasJsonDocument: boolean;
}

export interface EtaJsonDownloadAction {
  readonly type: 'ir.actions.act_url';
  readonly url: string;
  readonly target: 'new';
}

/**
 * `pos.order.download_l10n_eg_edi_pos_json_doc_file`
 * (l10n_eg_edi_pos/models/pos_order.py:151-163): the attachment download URL
 * for the stored envelope, or the user error when nothing was recorded yet.
 */
export function etaJsonDownloadAction(input: EtaJsonDownloadInput): EtaJsonDownloadAction {
  if (!input.hasJsonDocument) {
    throw new Error('No ETA submission has been recorded yet for this receipt.');
  }
  const params: (readonly [string, string])[] = [
    ['model', input.model],
    ['id', String(input.id)],
    ['field', 'l10n_eg_edi_pos_json_doc_file'],
    ['filename', etaJsonAttachmentName(input.orderName)],
    ['mimetype', 'application/json'],
    ['download', 'true'],
  ];
  return {
    type: 'ir.actions.act_url',
    url: `/web/content/?${pythonUrlencode(params)}`,
    target: 'new',
  };
}

export interface EtaResendNotification {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'danger';
    readonly title: string;
    readonly message: string;
    readonly sticky: true;
  };
}

/**
 * `pos.order.action_l10n_eg_edi_pos_resend`
 * (l10n_eg_edi_pos/models/pos_order.py:136-149): a sticky danger
 * notification when the resend returns an error, nothing otherwise.
 */
export function etaResendNotification(errorMessage: string): EtaResendNotification | null {
  if (!errorMessage) return null;
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'danger',
      title: 'ETA Submission Failed',
      message: errorMessage,
      sticky: true,
    },
  };
}

/** The chatter post of an accepted receipt (l10n_eg_edi_pos/models/pos_order.py:105-108). */
export const ETA_RECEIPT_SUBMITTED_MESSAGE = 'Receipt submitted to ETA.';
