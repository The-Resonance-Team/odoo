import { concatBytes, joinBytes } from './bytes';
import { encodeCp1251 } from './cp1251';
import { l10nKeFmt, stripKeChars } from './format';

/** The `res.partner` values the open-invoice command reads. */
export interface KePartnerAddress {
  readonly name: string | null;
  readonly vat: string | null;
  readonly countryCode: string | null;
  readonly street: string | null;
  readonly street2: string | null;
  readonly zip: string | null;
  readonly city: string | null;
}

/** The move values the open-invoice command reads. */
export interface KeOpenInvoiceInput {
  readonly moveType: string;
  readonly name: string;
  readonly commercialPartner: KePartnerAddress;
  readonly partner: KePartnerAddress;
  readonly reversedEntryCuInvoiceNumber: string | null;
}

/** Command: open fiscal record (account_move.py:154). */
export const KE_OPEN_FISCAL_RECORD = 0x30;

/**
 * `_l10n_ke_cu_open_invoice_message`
 * (l10n_ke_edi_tremol/models/account_move.py:128-155): the 0x30 command with
 * the semicolon-separated header fields, each justified/truncated to its
 * fixed device width. The customer VAT is sent only for a Kenyan commercial
 * partner, and a credit note appends the related invoice number.
 */
export function serializeOpenInvoice(input: KeOpenInvoiceInput): Uint8Array {
  const headquarters =
    (input.commercialPartner.street ?? '') + (input.commercialPartner.street2 ?? '');
  const customerAddress = (input.partner.street ?? '') + (input.partner.street2 ?? '');
  const postcodeAndCity = (input.partner.zip ?? '') + (input.partner.city ?? '');
  const vat =
    input.commercialPartner.countryCode === 'KE' ? (input.commercialPartner.vat ?? '').trim() : '';

  const elements: Uint8Array[] = [
    encodeCp1251('1'), // reserved
    encodeCp1251('     0'), // reserved
    encodeCp1251('0'), // reserved
    encodeCp1251(input.moveType === 'out_invoice' ? '1' : 'A'), // 'A' for a credit note
    l10nKeFmt(input.commercialPartner.name, 30),
    l10nKeFmt(vat, 14),
    l10nKeFmt(headquarters, 30),
    l10nKeFmt(customerAddress, 30),
    l10nKeFmt(postcodeAndCity, 30),
    l10nKeFmt('', 30), // exemption number
  ];
  if (input.moveType === 'out_refund') {
    elements.push(l10nKeFmt(input.reversedEntryCuInvoiceNumber, 19));
  }
  // Trader system invoice number: last 15 clean characters, space-padded.
  elements.push(encodeCp1251(stripKeChars(input.name).slice(-15).padEnd(15)));

  return concatBytes([Uint8Array.of(KE_OPEN_FISCAL_RECORD), joinBytes(elements, 0x3b)]);
}
