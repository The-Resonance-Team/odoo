/**
 * Shared value types of the SII port.
 *
 * The port keeps Odoo's names for the records it reads (partner, company,
 * invoice line) but they are plain values: no ORM, no database, no clock.
 * Tax amounts are computed by `pkg-tax`, which needs pkg-tax's own
 * `TaxInput`/`BaseLineInput` shapes; the SII-specific metadata (the
 * `l10n_es_*` fields) is carried alongside them here.
 */
import type {
  BaseLineInput,
  CurrencyInput,
  GroupTaxInput,
  RoundingMethodInput,
  TaxInput,
} from '@odoo/pkg-tax';

/** Odoo `move_type` values the SII addon reads. */
export type SiiMoveType =
  | 'entry'
  | 'out_invoice'
  | 'out_refund'
  | 'out_receipt'
  | 'in_invoice'
  | 'in_refund'
  | 'in_receipt';

/** Odoo `l10n_es_type` selection of `account.tax` (l10n_es/models/account_tax.py:33-47). */
export type SiiTaxType =
  | 'exento'
  | 'sujeto'
  | 'sujeto_agricultura'
  | 'sujeto_isp'
  | 'no_sujeto'
  | 'no_sujeto_loc'
  | 'no_deducible'
  | 'retencion'
  | 'recargo'
  | 'dua'
  | 'ignore';

/** `res.company.l10n_es_sii_tax_agency` selection (models/res_company.py:19-27). */
export type SiiTaxAgency = 'aeat' | 'gipuzkoa' | 'bizkaia' | 'navarra';

/** `l10n_es_edi_sii.document.state` (models/l10n_es_edi_sii_document.py:91-101). */
export type SiiDocumentState =
  | 'to_send'
  | 'accepted'
  | 'accepted_with_errors'
  | 'to_cancel'
  | 'cancelled';

/** `account.move.l10n_es_edi_sii_state` selection (models/account_move.py:46-56). */
export type SiiMoveState = 'to_send' | 'to_cancel' | 'sent' | 'accepted_with_errors' | 'cancelled';

/** A date as Odoo stores it: an ISO `YYYY-MM-DD` string or a JS `Date`. */
export type SiiDateLike = string | Date;

/**
 * The Spanish identification values of a partner, as l10n_es reads them
 * (l10n_es/models/res_partner.py:10-30). `hasVat` is Odoo's `has_vat`
 * compute, supplied by the caller because VAT validation belongs to base.
 */
export interface SiiPartner {
  readonly name: string;
  readonly vat?: string | null;
  readonly hasVat?: boolean;
  readonly countryCode?: string | null;
  readonly stateCode?: string | null;
  /** `l10n_es_passport` (ES_PASSPORT additional identifier). */
  readonly passport?: string | null;
  /** `l10n_es_foreign_id` (ES_FOREIGN_ID). */
  readonly foreignId?: string | null;
  /** `l10n_es_res_cert` (ES_RES_CERT). */
  readonly resCert?: string | null;
  /** `l10n_es_other_id` (ES_OTHER_ID). */
  readonly otherId?: string | null;
}

/**
 * The company fields the SII decisions read (models/res_company.py,
 * models/account_move.py). `currency` is `company_id.currency_id` and
 * `taxCalculationRoundingMethod` its `tax_calculation_rounding_method`;
 * both feed pkg-tax.
 */
export interface SiiCompany {
  readonly name: string;
  readonly vat?: string | null;
  readonly countryCode?: string | null;
  readonly partner: SiiPartner;
  readonly currency: CurrencyInput;
  readonly taxCalculationRoundingMethod: RoundingMethodInput;
  readonly hasVat?: boolean;
  readonly hasSiiCertificate?: boolean;
  readonly taxAgency?: SiiTaxAgency | null;
  readonly returnPeriodicity?: 'monthly' | 'trimester' | null;
}

/** The `l10n_es_*` fields of `account.tax` this addon groups by. */
export interface SiiTaxMeta {
  /** `account.tax.name`, only read to build error messages. */
  readonly name?: string;
  readonly l10nEsType?: SiiTaxType | null;
  readonly l10nEsExemptReason?: string | null;
  readonly l10nEsBienInversion?: boolean;
  readonly taxScope?: 'service' | 'consu' | null;
}

/** An `account.tax` with its SII metadata. */
export type SiiTax = TaxInput & SiiTaxMeta;

/** A `group` tax whose children are `account.tax` records. */
export interface SiiTaxGroup extends GroupTaxInput, SiiTaxMeta {
  readonly children: readonly SiiTax[];
}

export type SiiTaxOrGroup = SiiTax | SiiTaxGroup;

/** One `account.move.line` of `display_type = 'product'`, as a pkg-tax base line. */
export interface SiiInvoiceLine extends Omit<BaseLineInput, 'taxes'> {
  readonly taxes: readonly SiiTaxOrGroup[];
  /** `display_type`; only `product` lines are sent to SII. */
  readonly displayType?: string;
  /** `account.move.line.display_name`, only read to build error messages. */
  readonly displayName?: string;
}

/**
 * One `account.move` as the SII payload builder reads it. Fields mirror
 * the Odoo names used in models/account_move.py:473-650.
 */
export interface SiiInvoice {
  readonly name: string;
  readonly ref?: string | null;
  readonly moveType: SiiMoveType;
  /** `move.date` (accounting date). */
  readonly date: SiiDateLike;
  /** `move.invoice_date`. */
  readonly invoiceDate: SiiDateLike;
  readonly deliveryDate?: SiiDateLike | null;
  readonly invoiceOrigin?: string | null;
  /** `move.l10n_es_invoice_type` (l10n_es). */
  readonly l10nEsInvoiceType: string;
  /** `move.l10n_es_regime_code` (l10n_es). */
  readonly l10nEsRegimeCode?: string | null;
  /** `move.l10n_es_regime_code_additional` (l10n_es). */
  readonly l10nEsRegimeCodeAdditional?: string | null;
  readonly l10nEsRegistrationDate?: SiiDateLike | null;
  readonly company: SiiCompany;
  readonly commercialPartner: SiiPartner;
  readonly lines: readonly SiiInvoiceLine[];
  /** `move.amount_total_signed` in company currency. */
  readonly amountTotalSigned: number;
  /** `move.l10n_es_real_estate_id` values, when the bridge module is installed. */
  readonly realEstate?: { readonly location: string; readonly cadastralReference: string } | null;
  /** `fields.Date.context_today(move)`; defaults to `date` when omitted. */
  readonly today?: SiiDateLike;
  /** The `base.europe` country codes; defaults to the Odoo 20 group. */
  readonly europeanCountryCodes?: readonly string[];
}
