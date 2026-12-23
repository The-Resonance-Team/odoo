// Plain values for the POS QR payment decisions.
//
// l10n_test_pos_qr_payment has no models: it exercises point_of_sale QR
// payments through res.partner.bank and the BE/CH/HK/BR localizations.
// These interfaces are the field values those flows read, without
// recordsets, ORM fields or the database.

/** The partner fields the QR payloads and checks read. */
export interface PosQrPartner {
  readonly name: string | null;
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  /** country_id.code. */
  readonly countryCode?: string | null;
}

/** res.currency values the QR decisions read. */
export interface PosQrCurrency {
  readonly name: string;
  /** res.currency.rounding. */
  readonly rounding: number;
  /** res.currency.decimal_places. */
  readonly decimalPlaces: number;
}

/** The res.partner.bank values the four tested localizations read. */
export interface PosQrBank {
  readonly accountNumber: string;
  /** sanitized_account_number. */
  readonly sanitizedAccountNumber?: string | null;
  /** account_type: 'iban' or another selection value. */
  readonly accountType?: string | null;
  readonly bankBic?: string | null;
  readonly holderName?: string | null;
  /** country_code (country_id.code). */
  readonly countryCode: string | null;
  readonly includeReference?: boolean;
  readonly proxyType?: string | null;
  readonly proxyValue?: string | null;
  readonly partner?: PosQrPartner | null;
  /** display_name, used by the Pix proxy error. */
  readonly displayName?: string | null;
  /** l10n_ch_qr_iban. */
  readonly qrIban?: string | null;
}
