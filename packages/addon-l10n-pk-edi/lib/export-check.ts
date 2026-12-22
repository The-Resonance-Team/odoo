// The `_l10n_pk_edi_export_check` alert maps.
// Source: odoo-old/addons/l10n_pk_edi/ at Odoo 20 commit 67611077d3ee.
// Odoo groups records by their error tuple and builds a records action for the
// invalid set; the action record itself is ORM behavior, so the alert carries
// the record ids and an action descriptor instead.

import {
  pkCompanyError,
  pkMoveError,
  pkPartnerError,
  pkProductError,
  pkUomError,
  type PkAlertLevel,
  type PkCompanyValidationInput,
  type PkErrorTuple,
  type PkMoveValidationInput,
  type PkPartnerValidationInput,
  type PkProductValidationInput,
  type PkUomValidationInput,
} from './validation';

export type PkAlertAction =
  | { readonly kind: 'records' }
  | { readonly kind: 'settings'; readonly context: { readonly module: 'account' } };

export interface PkAlert {
  readonly errorCode: string;
  readonly message: string;
  readonly level: PkAlertLevel;
  readonly actionText: string;
  readonly recordIds: readonly number[];
  readonly action: PkAlertAction;
}

export interface PkRecordError {
  readonly id: number;
  readonly error: PkErrorTuple | null;
}

/**
 * The shared body of every `_l10n_pk_edi_export_check`: group by the full
 * error tuple, then key the result by error code (a later group with the same
 * code replaces the earlier alert, like dict.update). The action text is the
 * model's own "View ...(s)" label.
 */
export function groupPkAlerts(
  records: readonly PkRecordError[],
  actionText: string,
  actionFor: (error: PkErrorTuple) => PkAlertAction = () => ({ kind: 'records' }),
): PkAlert[] {
  const groups = new Map<string, { error: PkErrorTuple; ids: number[] }>();
  for (const record of records) {
    if (!record.error) {
      continue;
    }
    const key = `${record.error.errorCode}\u0000${record.error.message}\u0000${record.error.level}`;
    const group = groups.get(key) ?? { error: record.error, ids: [] };
    group.ids.push(record.id);
    groups.set(key, group);
  }
  const alerts = new Map<string, PkAlert>();
  for (const { error, ids } of groups.values()) {
    alerts.set(error.errorCode, {
      errorCode: error.errorCode,
      message: error.message,
      level: error.level,
      actionText,
      recordIds: ids,
      action: actionFor(error),
    });
  }
  return [...alerts.values()];
}

/** The chained `alerts.update(...)` of _get_alerts: later lists win per error code. */
export function mergePkAlerts(
  ...alertLists: readonly (readonly PkAlert[])[]
): Record<string, PkAlert> {
  const merged: Record<string, PkAlert> = {};
  for (const alerts of alertLists) {
    for (const alert of alerts) {
      merged[alert.errorCode] = alert;
    }
  }
  return merged;
}

export type PkMoveRecord = PkMoveValidationInput & { readonly id: number };
export type PkCompanyRecord = PkCompanyValidationInput & { readonly id: number };
export type PkPartnerRecord = PkPartnerValidationInput & { readonly id: number };
export type PkProductRecord = PkProductValidationInput & { readonly id: number };
export type PkUomRecord = PkUomValidationInput & { readonly id: number };

/** account.move._l10n_pk_edi_export_check (models/account_move.py:124-139). */
export function pkMoveExportCheck(moves: readonly PkMoveRecord[]): PkAlert[] {
  return groupPkAlerts(
    moves.map((move) => ({ id: move.id, error: pkMoveError(move) })),
    'View Invoice(s)',
  );
}

/**
 * res.company._l10n_pk_edi_export_check (models/res_company.py:199-218): the
 * missing-token alert opens the settings instead of the company records.
 */
export function pkCompanyExportCheck(companies: readonly PkCompanyRecord[]): PkAlert[] {
  return groupPkAlerts(
    companies.map((company) => ({ id: company.id, error: pkCompanyError(company) })),
    'View Company/ies',
    (error) =>
      error.errorCode === 'l10n_pk_edi_company_auth_key_missing'
        ? { kind: 'settings', context: { module: 'account' } }
        : { kind: 'records' },
  );
}

/** res.partner._l10n_pk_edi_export_check (models/res_partner.py:44-61). */
export function pkPartnerExportCheck(partners: readonly PkPartnerRecord[]): PkAlert[] {
  return groupPkAlerts(
    partners.map((partner) => ({ id: partner.id, error: pkPartnerError(partner) })),
    'View Partner(s)',
  );
}

/** product.product._l10n_pk_edi_export_check (models/product_product.py:30-45). */
export function pkProductExportCheck(products: readonly PkProductRecord[]): PkAlert[] {
  return groupPkAlerts(
    products.map((product) => ({ id: product.id, error: pkProductError(product) })),
    'View Product(s)',
  );
}

/** uom.uom._l10n_pk_edi_export_check (models/uom_uom.py:61-81). */
export function pkUomExportCheck(uoms: readonly PkUomRecord[]): PkAlert[] {
  return groupPkAlerts(
    uoms.map((uom) => ({ id: uom.id, error: pkUomError(uom) })),
    'View UOM(s)',
  );
}

/**
 * account.move.send._get_alerts, PK half (models/account_move_send.py:38-52):
 * the five checks of the selected PK moves, merged in Odoo's order.
 */
export interface PkExportAlertsInput {
  readonly moves: readonly PkMoveRecord[];
  readonly companies: readonly PkCompanyRecord[];
  readonly partners: readonly PkPartnerRecord[];
  readonly products: readonly PkProductRecord[];
  readonly uoms: readonly PkUomRecord[];
}

export function collectPkExportAlerts(input: PkExportAlertsInput): Record<string, PkAlert> {
  return mergePkAlerts(
    pkMoveExportCheck(input.moves),
    pkCompanyExportCheck(input.companies),
    pkPartnerExportCheck(input.partners),
    pkProductExportCheck(input.products),
    pkUomExportCheck(input.uoms),
  );
}

/**
 * The selection test of _get_alerts (models/account_move_send.py:41): a move
 * is checked when one of the two PK EDI options is among its extra EDIs.
 */
export function hasPkExtraEdi(extraEdis: readonly string[]): boolean {
  return extraEdis.includes('l10n_pk_edi') || extraEdis.includes('l10n_pk_edi_test');
}
