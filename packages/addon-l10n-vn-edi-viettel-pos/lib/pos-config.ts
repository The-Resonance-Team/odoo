// Pure port of the `pos.config` extension of the Vietnam POS e-invoicing
// addon. Source: odoo-old/addons/l10n_vn_edi_viettel_pos/models/pos_config.py.
// The fields and their storage stay in the caller; these functions only decide
// the computed symbol and the extra value the POS data loader sends.

import type { PosDataRecord, PosSymbolRef } from './types';

/** `l10n_vn_auto_send_to_sinvoice` is a Boolean defaulting to True
 * (pos_config.py:9). */
export const AUTO_SEND_TO_SINVOICE_DEFAULT = true;

export interface PosSymbolComputeValues<T extends PosSymbolRef> {
  /** The stored `l10n_vn_pos_symbol` (empty recordset when unset). */
  readonly posSymbol: T | null | undefined;
  /** `company_id.l10n_vn_pos_default_symbol` (empty recordset when unset). */
  readonly companyDefaultSymbol: T | null | undefined;
}

/**
 * `_compute_l10n_vn_pos_symbol` (pos_config.py:20-24): keep an existing POS
 * symbol, otherwise copy the company default. It never clears a symbol, so an
 * unset pair stays unset.
 */
export function computePosSymbol<T extends PosSymbolRef>(
  values: PosSymbolComputeValues<T>,
): T | null {
  if (!values.posSymbol && values.companyDefaultSymbol) {
    return values.companyDefaultSymbol;
  }
  return values.posSymbol ?? null;
}

export interface PosConfigDataValues {
  /** Records returned by the base `_load_pos_data_read`. */
  readonly data: readonly PosDataRecord[];
  /** `env.company.country_id.code`. */
  readonly countryCode: string | null | undefined;
  /** `env.company.l10n_vn_pos_default_symbol` (empty recordset when unset). */
  readonly companyDefaultSymbol: PosSymbolRef | null | undefined;
}

/**
 * `PosConfig._load_pos_data_read` (pos_config.py:26-32): for a Vietnamese
 * company, flag the config record when either it or the company has a
 * SInvoice symbol. Odoo mutates `data[0]`; the port returns a new list with
 * the same resulting values.
 */
export function applyPosConfigSymbolData(values: PosConfigDataValues): PosDataRecord[] {
  const data = values.data.map((record) => ({ ...record }));
  if (data.length === 0 || values.countryCode !== 'VN') {
    return data;
  }
  const first = data[0]!;
  first._is_vn_edi_pos_applicable = Boolean(
    first.l10n_vn_pos_symbol || values.companyDefaultSymbol,
  );
  return data;
}
