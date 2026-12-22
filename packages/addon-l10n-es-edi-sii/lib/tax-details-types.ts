/**
 * SII tax-breakdown value types, shared by lib/taxes.ts.
 * Shapes transcribed from l10n_es_edi_sii/models/account_move.py:651-741.
 */
import type { CompanyInput, GroupingKey } from '@odoo/pkg-tax';

import type { SiiInvoiceLine, SiiTax, SiiTaxType } from './types';

export interface SiiVatDetail {
  TipoImpositivo?: number;
  BaseImponible?: number;
  CuotaRepercutida?: number;
  CuotaSoportada?: number;
  CuotaRecargoEquivalencia?: number;
  TipoRecargoEquivalencia?: number;
  PorcentCompensacionREAGYP?: number;
  ImporteCompensacionREAGYP?: number;
  BienInversion?: 'S';
}

export interface SiiExentaDetail {
  BaseImponible: number;
  CausaExencion: string | null;
}

/** The `TipoDesglose`/node payload; key presence follows Odoo's setdefault calls. */
export interface SiiTaxDetailsInfo {
  Sujeta?: {
    Exenta?: { DetalleExenta: SiiExentaDetail[] };
    NoExenta?: { TipoNoExenta: 'S1' | 'S2' | 'S3'; DesgloseIVA?: { DetalleIVA: SiiVatDetail[] } };
  };
  NoSujeta?: {
    ImportePorArticulos7_14_Otros?: number;
    ImporteTAIReglasLocalizacion?: number;
  };
  DetalleIVA?: SiiVatDetail[];
}

export interface SiiTaxDetailsTotals {
  readonly baseAmount: number;
  readonly taxAmount: number;
  readonly baseAmountCurrency: number;
  readonly taxAmountCurrency: number;
}

export interface SiiTaxDetailsResult {
  readonly taxDetailsInfo: SiiTaxDetailsInfo;
  readonly taxDetails: SiiTaxDetailsTotals;
  readonly taxAmountDeductible: number;
  readonly taxAmountRetention: number;
  readonly baseAmountNotSubject: number;
  readonly S1List: SiiVatDetail[];
  readonly S2List: SiiVatDetail[];
}

export interface SiiTaxDetailsOptions {
  /** The product move lines (pkg-tax base lines) of one invoice. */
  readonly lines: readonly SiiInvoiceLine[];
  readonly company: CompanyInput;
  readonly isSaleDocument: boolean;
  readonly isRefund: boolean;
  /** Odoo's `filter_invl_to_apply`; the `ignore`-only filter is applied first. */
  readonly filterInvoiceLine?: (line: SiiInvoiceLine) => boolean;
  /** Metadata of taxes not present on a line, looked up by tax id. */
  readonly taxPool?: readonly SiiTax[];
}

/** Odoo's grouping_key_generator, as a pkg-tax GroupingKey. */
export interface SiiTaxGroupingKey extends GroupingKey {
  readonly key: string;
  readonly appliedTaxAmount: number;
  readonly l10nEsType: SiiTaxType | null;
  readonly l10nEsExemptReason: string | null;
  readonly l10nEsBienInversion: boolean;
}
