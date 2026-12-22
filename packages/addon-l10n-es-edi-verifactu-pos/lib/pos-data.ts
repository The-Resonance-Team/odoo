// Values loaded into the POS frontend for the Veri*Factu configuration.
import type { RefundReasonOption } from './refund';

/**
 * `_load_pos_data_fields` (l10n_es_edi_verifactu_pos/models/res_company.py:7-9): the company
 * fields sent to the POS get `l10n_es_edi_verifactu_required` appended, a second time if the
 * caller already has it (Odoo concatenates unconditionally).
 */
export function posDataFields(fields: readonly string[]): string[] {
  return [...fields, 'l10n_es_edi_verifactu_required'];
}

/**
 * `_load_pos_data_read` (l10n_es_edi_verifactu_pos/models/pos_config.py:12-22): when data is
 * loaded for a Veri*Factu config, the first record also carries the refund reasons as
 * `_verifactu_invoice_types`. Odoo mutates `data[0]`; the port returns a new array.
 */
export function posConfigData<T extends Record<string, unknown>>(input: {
  readonly data: readonly T[];
  readonly verifactuRequired: boolean;
  readonly refundReasons: readonly RefundReasonOption[];
}): readonly T[] {
  if (input.data.length === 0 || !input.verifactuRequired) return input.data;
  const [first, ...rest] = input.data;
  return [
    {
      ...first,
      _verifactu_invoice_types: input.refundReasons.map(({ value, name }) => ({ value, name })),
    } as T,
    ...rest,
  ];
}

/**
 * `_l10n_es_get_pos_edi_mode` override (l10n_es_edi_verifactu_pos/models/res_company.py:11-13,
 * base at l10n_es/models/res_company.py:54-60): Veri*Factu when required, the super mode
 * otherwise.
 */
export function posEdiMode(input: {
  readonly verifactuRequired: boolean;
  readonly fallbackMode: string | null;
}): string | null {
  return input.verifactuRequired ? 'verifactu' : input.fallbackMode;
}

/**
 * `waitForPushOrder` patch (l10n_es_edi_verifactu_pos/static/src/app/models/order.js:4-10):
 * a Veri*Factu company always waits for the server answer, otherwise the super value is kept.
 */
export function waitForPushOrder(input: {
  readonly verifactuRequired: boolean;
  readonly superValue: boolean;
}): boolean {
  return input.verifactuRequired ? true : input.superValue;
}
