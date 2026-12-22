// The FBR e-invoice envelope.
// Source: odoo-old/addons/l10n_pk_edi/models/account_move.py:205-211,
// :291-332 (_l10n_pk_edi_generate_invoice_json) at Odoo 20 commit 67611077d3ee.
// The move's ORM records are read by the caller; this takes plain values and
// returns the exact JSON object FBR receives.

import { jsonFloatRound } from './float';
import type { PkInvoiceLinePayload } from './line-payload';
import { PK_PROVINCE_FBR_NAMES, fbrCustomerStatusLabel } from './selections';

export interface PkDebitOrigin {
  readonly status?: string | false | null;
  /** `l10n_pk_edi_reference`. */
  readonly reference?: string | false | null;
}

export interface PkInvoicePayloadInput {
  /** `move.move_type`. */
  readonly moveType: string;
  /** `move.invoice_date` as an ISO day, or null for Odoo's False. */
  readonly invoiceDate: string | null;
  readonly name: string;
  readonly amountTotal: number;
  readonly currencyDecimalPlaces: number;
  /** `company.vat`; Odoo assumes it is set (the export check reports it otherwise). */
  readonly companyVat: string;
  /** `company.partner_id.display_name`. */
  readonly sellerBusinessName: string;
  /** `company.partner_id.state_id.code`. */
  readonly sellerStateCode?: string | false | null;
  /** `company.partner_id._display_address()`, newlines included. */
  readonly sellerAddress?: string | false | null;
  /** `partner.vat`. */
  readonly buyerVat?: string | false | null;
  readonly buyerBusinessName: string;
  /** `partner.state_id.code`. */
  readonly buyerStateCode?: string | false | null;
  /** `partner._display_address()`, newlines included. */
  readonly buyerAddress?: string | false | null;
  /** `partner.l10n_pk_edi_fbr_customer_status`. */
  readonly buyerFbrStatus?: string | false | null;
  readonly items: readonly PkInvoiceLinePayload[];
  /** `company._l10n_pk_edi_is_test_mode()`. */
  readonly testMode: boolean;
  /** `l10n_pk_edi.test_scenario_id`; Odoo's get_str default is ''. */
  readonly scenarioId?: string;
  /** `move.debit_origin_id`, null when unset. */
  readonly debitOrigin?: PkDebitOrigin | null;
  /** `move.l10n_pk_edi_refund_reason`. */
  readonly refundReason?: string | false | null;
  /** The instant Odoo's `fields.Datetime.now()` would return, as a Date. */
  readonly utcNow: Date;
}

export interface PkInvoicePayload {
  invoiceType: string;
  invoiceDate: string;
  invoiceTime: string;
  invoiceRefNo: string;
  invoiceTotalAmount: number;
  sellerNTNCNIC: string;
  sellerBusinessName: string;
  sellerProvince: string;
  sellerAddress: string;
  buyerNTNCNIC: string;
  buyerBusinessName: string;
  buyerProvince: string;
  buyerAddress: string;
  buyerRegistrationType: string;
  items: PkInvoiceLinePayload[];
  scenarioId?: string;
  reason?: string;
}

/**
 * _get_l10n_pk_edi_invoice_type (models/account_move.py:205-211): only an
 * out invoice is e-invoiced, as a Debit Note when it comes from a debit origin
 * and a Sale Invoice otherwise; credit notes and entries return ''.
 */
export function pkInvoiceType(moveType: string, hasDebitOrigin: boolean): string {
  if (moveType === 'out_invoice') {
    return hasDebitOrigin ? 'Debit Note' : 'Sale Invoice';
  }
  return '';
}

/**
 * The invoiceTime field (:295): Odoo converts the current UTC datetime to the
 * Asia/Karachi timezone and formats it '%H:%M:%S'. Pakistan Standard Time is
 * UTC+5 without DST today; Intl also applies the historical DST rules Odoo's
 * timezone conversion would.
 */
export function karachiTimeOfDay(utcNow: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(utcNow);
  const part = (type: string): string => parts.find((entry) => entry.type === type)?.value ?? '00';
  return `${part('hour')}:${part('minute')}:${part('second')}`;
}

function provinceName(stateCode: string | false | null | undefined): string {
  return (stateCode && PK_PROVINCE_FBR_NAMES[stateCode]) || '';
}

function singleLineAddress(address: string | false | null | undefined): string {
  return (address || '').replaceAll('\n', ' ');
}

/**
 * _l10n_pk_edi_generate_invoice_json (models/account_move.py:291-332):
 * seller, buyer, the Karachi clock, the FBR reference and the line items.
 * A debit note against an origin FBR already accepted (sent or sent_test)
 * replaces the reference with the origin's and carries the refund reason;
 * in sandbox mode that reference gets a '*test*' suffix because FBR rejects a
 * repeated one. scenarioId rides along only in test mode.
 */
export function buildPkInvoicePayload(input: PkInvoicePayloadInput): PkInvoicePayload {
  const isDebitNote = input.moveType === 'out_invoice' && Boolean(input.debitOrigin);
  const payload: PkInvoicePayload = {
    invoiceType: pkInvoiceType(input.moveType, Boolean(input.debitOrigin)),
    invoiceDate: input.invoiceDate ?? 'False',
    invoiceTime: karachiTimeOfDay(input.utcNow),
    invoiceRefNo: input.name,
    invoiceTotalAmount: jsonFloatRound(Math.abs(input.amountTotal), input.currencyDecimalPlaces),
    sellerNTNCNIC: input.companyVat.replaceAll('-', ''),
    sellerBusinessName: input.sellerBusinessName,
    sellerProvince: provinceName(input.sellerStateCode),
    sellerAddress: singleLineAddress(input.sellerAddress),
    buyerNTNCNIC:
      input.buyerFbrStatus === 'registered'
        ? (input.buyerVat || '').replaceAll('-', '')
        : '0000000',
    buyerBusinessName: input.buyerBusinessName,
    buyerProvince: provinceName(input.buyerStateCode),
    buyerAddress: singleLineAddress(input.buyerAddress),
    buyerRegistrationType: fbrCustomerStatusLabel(input.buyerFbrStatus),
    items: [...input.items],
  };
  if (input.testMode) {
    payload.scenarioId = input.scenarioId ?? '';
  }
  const origin = input.debitOrigin;
  if (isDebitNote && origin && (origin.status === 'sent' || origin.status === 'sent_test')) {
    payload.reason = input.refundReason || '';
    payload.invoiceRefNo = origin.reference || '';
    if (input.testMode && payload.invoiceRefNo) {
      payload.invoiceRefNo += '*test*';
    }
  }
  return payload;
}
