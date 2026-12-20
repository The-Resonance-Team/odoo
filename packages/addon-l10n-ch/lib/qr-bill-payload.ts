// Pure port of the Swiss QR-bill payload.
// Sources: odoo-old/addons/l10n_ch/models/res_bank.py
// (_l10n_ch_get_qr_vals :103-167, _get_qr_code_generation_params :174-186),
// odoo-old/odoo/addons/base/models/res_partner_bank.py
// (sanitize_account_number :8-11) and the QR helpers in ./qr-bill.
// Plain values only: no ORM, recordsets or database.

import { sanitizeAccountNumber } from './iban';
import {
  filterSwissQrText,
  isIso11649Reference,
  partnerAddressLines,
  type SwissQrAddress,
} from './qr-bill';

/** The bank account owner (Odoo's res.partner.bank.partner_id). */
export interface SwissQrCreditor extends SwissQrAddress {
  readonly iban: string;
  readonly qrIban?: string | null;
  readonly holderName?: string | null;
  readonly name?: string | null;
  readonly countryCode?: string | null;
}

/** The invoice customer (Odoo's debtor_partner). */
export interface SwissQrDebtor extends SwissQrAddress {
  /** Odoo reads commercial_partner_id.name for the ultimate debtor. */
  readonly name: string;
  readonly countryCode?: string | null;
}

/** Everything _l10n_ch_get_qr_vals takes from the ORM record. */
export interface SwissQrBillInput {
  readonly creditor: SwissQrCreditor;
  readonly debtor: SwissQrDebtor;
  readonly amount: number;
  /** Odoo falls back to the company currency; the caller resolves it. */
  readonly currencyName: string;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
}

/** Python '{:.2f}' for ordinary amounts; ties follow toFixed, not Python's round-half-even. */
function formatAmount(amount: number): string {
  return amount.toFixed(2);
}

/**
 * The Swiss QR payload lines (_l10n_ch_get_qr_vals, res_bank.py:103-167).
 *
 * A QR-IBAN forces reference type QRR and uses the QR-IBAN as the account; a
 * QR-IBAN is only sent with a QR-reference (checked by checkSwissQrCode).
 * Otherwise an ISO 11649 reference becomes SCOR, and anything else is NON.
 * Newlines are replaced by spaces in every line, as Odoo does at the end.
 */
export function buildSwissQrValues(input: SwissQrBillInput): string[] {
  const { creditor, debtor } = input;
  let comment = '';
  if (input.freeCommunication) {
    const filtered = filterSwissQrText(input.freeCommunication);
    comment = filtered.length > 140 ? `${filtered.slice(0, 137)}...` : filtered;
  }

  const [credStreet, credStreetNumber, credZip, credCity] = partnerAddressLines(creditor);
  const [debtStreet, debtStreetNumber, debtZip, debtCity] = partnerAddressLines(debtor);

  let referenceType = 'NON';
  let reference = '';
  let accountNumber = sanitizeAccountNumber(creditor.iban);
  if (creditor.qrIban) {
    referenceType = 'QRR';
    reference = input.structuredCommunication ?? '';
    accountNumber = sanitizeAccountNumber(creditor.qrIban);
  } else if (isIso11649Reference(input.structuredCommunication)) {
    referenceType = 'SCOR';
    reference = (input.structuredCommunication ?? '').split(' ').join('');
  }

  const creditorName = filterSwissQrText(creditor.holderName || creditor.name);
  const debtorName = filterSwissQrText(debtor.name);

  const lines = [
    'SPC',
    '0200',
    '1',
    accountNumber,
    'S',
    creditorName.slice(0, 70),
    credStreet,
    credStreetNumber,
    credZip,
    credCity,
    creditor.countryCode ?? '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    formatAmount(input.amount),
    input.currencyName,
    'S',
    debtorName.slice(0, 70),
    debtStreet,
    debtStreetNumber,
    debtZip,
    debtCity,
    debtor.countryCode ?? '',
    referenceType,
    reference,
    comment,
    'EPD',
  ];
  return lines.map((line) => line.replace(/\n/g, ' '));
}

/** The barcode parameters Odoo builds for the Swiss QR code (res_bank.py:174-186). */
export interface SwissQrGenerationParams {
  readonly barcodeType: 'QR';
  readonly width: 256;
  readonly height: 256;
  readonly quiet: 0;
  readonly mask: 'ch_cross';
  readonly value: string;
  /** Swiss QR codes require error correction level M. */
  readonly barLevel: 'M';
}

/**
 * The QR generation parameters (_get_qr_code_generation_params,
 * res_bank.py:174-186): fixed 256x256 QR, no quiet zone, the Swiss cross mask,
 * error correction M and the payload joined by newlines.
 */
export function swissQrGenerationParams(input: SwissQrBillInput): SwissQrGenerationParams {
  return {
    barcodeType: 'QR',
    width: 256,
    height: 256,
    quiet: 0,
    mask: 'ch_cross',
    value: buildSwissQrValues(input).join('\n'),
    barLevel: 'M',
  };
}
