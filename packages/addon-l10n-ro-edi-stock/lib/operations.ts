// Operation-type driven selections of Odoo 20's l10n_ro_edi_stock.
// Source: odoo-old/addons/l10n_ro_edi_stock/models/stock_picking.py
//   _l10n_ro_edi_stock_reset_variable_selection_fields :309-319
//   _compute_l10n_ro_edi_stock_default_location_type    :321-336
//   _compute_l10n_ro_edi_stock_available_operation_scopes :338-346
//   _compute_l10n_ro_edi_stock_available_location_types :348-352
//   _l10n_ro_edi_stock_get_available_location_types     :937-947
// and models/stock_picking_batch.py for the same methods :74-84, :86-101,
// :103-111 and :113-117. The batch and picking computes agree; the batch
// default-location compute assigns the start value in its end branch
// (batch.py:96-97), which is a no-op and yields the same pair.

import {
  LOCATION_TYPE_MAP,
  OPERATION_SCOPES,
  OPERATION_TYPE_TO_ALLOWED_SCOPE_CODES,
  type LocationSide,
} from './constants';

/**
 * _compute_l10n_ro_edi_stock_available_operation_scopes
 * (stock_picking.py:338-346, batch.py:103-111): the allowed scope codes as
 * the comma separated selection domain string. With no operation type every
 * scope is allowed; a type missing from the map allows only 9999.
 */
export function availableOperationScopes(operationType?: string | false | null): string {
  const allowed = operationType
    ? (OPERATION_TYPE_TO_ALLOWED_SCOPE_CODES[operationType] ?? ['9999'])
    : OPERATION_SCOPES.map(([code]) => code);
  return allowed.join(',');
}

/**
 * _l10n_ro_edi_stock_get_available_location_types (stock_picking.py:937-947):
 * comma separated location types for one route side. Customs offices are
 * available only for the import/export code of that side, border crossing
 * points for the side's listed operation types, and the warehouse location
 * always.
 */
export function availableLocationTypes(
  operationType: string | false | null | undefined,
  location: LocationSide,
): string {
  const side = LOCATION_TYPE_MAP[location];
  if (operationType === side.customsCode) {
    return 'location,bcp,customs';
  }
  if (operationType && (side.bcpCodes as readonly string[]).includes(operationType)) {
    return 'location,bcp';
  }
  return 'location';
}

export interface DefaultLocationTypes {
  readonly start: string | false;
  readonly end: string | false;
}

/**
 * _compute_l10n_ro_edi_stock_default_location_type (stock_picking.py:321-336,
 * batch.py:86-101): a Romanian fiscal company defaults each empty side to
 * 'location' and keeps a chosen value; another fiscal country clears both.
 */
export function defaultLocationTypes(input: {
  readonly companyFiscalCountryCode?: string | false | null;
  readonly startLocType?: string | false | null;
  readonly endLocType?: string | false | null;
}): DefaultLocationTypes {
  if (input.companyFiscalCountryCode !== 'RO') {
    return { start: false, end: false };
  }
  return {
    start: input.startLocType || 'location',
    end: input.endLocType || 'location',
  };
}

export interface VariableSelectionReset {
  readonly operationScope: false;
  readonly startLocType: 'location';
  readonly endLocType: 'location';
}

/**
 * _l10n_ro_edi_stock_reset_variable_selection_fields onchange
 * (stock_picking.py:309-319, batch.py:74-84): changing the operation type
 * clears the scope and puts both route sides back on 'location'.
 */
export function resetVariableSelectionFields(): VariableSelectionReset {
  return { operationScope: false, startLocType: 'location', endLocType: 'location' };
}
