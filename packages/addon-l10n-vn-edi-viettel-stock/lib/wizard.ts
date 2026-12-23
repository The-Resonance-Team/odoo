// Pure port of the SInvoice send wizard values of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel_stock/wizard/l10n_vn_edi_send_wizard.py
//   action_send :20-58
// and odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
//   action_l10n_vn_send_to_sinvoice :120-171
// (Odoo 20 @ 67611077d3ee).
// Creating the wizard, the ir.attachment and the API calls stay in the caller.

import type { TransferNoteFieldLine } from './transfer-note-types';

/** One custom field as returned by SInvoiceService.get_custom_fields. */
export interface SinvoiceCustomField {
  readonly keyTag: string;
  readonly keyLabel: string;
  readonly valueType?: string | null;
  readonly isRequired?: boolean | null;
  readonly isSeller?: boolean | null;
}

/**
 * action_l10n_vn_send_to_sinvoice (stock_picking.py:140-161): the wizard lines
 * built from the template's custom fields, defaulting the well-known tags from
 * the picking. value_type defaults to 'text'; required and seller default to
 * false; an unknown tag gets ''.
 */
export function templateFieldLines(
  customFields: readonly SinvoiceCustomField[],
  defaults: Readonly<Record<string, string>>,
): TransferNoteFieldLine[] {
  return customFields.map((field) => ({
    keyTag: field.keyTag,
    keyLabel: field.keyLabel,
    valueType: field.valueType ?? 'text',
    isRequired: field.isRequired ?? false,
    isSeller: field.isSeller ?? false,
    value: defaults[field.keyTag] ?? '',
  }));
}

export interface TransferNoteDefaultInput {
  readonly pickingName: string;
  /** `location_id.warehouse_id.name`. */
  readonly sourceWarehouseName: string | null;
  /** `location_dest_id.warehouse_id.name`. */
  readonly destinationWarehouseName: string | null;
}

/**
 * action_l10n_vn_send_to_sinvoice (stock_picking.py:140-145): the pre-filled
 * values for the well-known custom field tags. Warehouse names fall back to
 * '' like Odoo's `or ''`.
 */
export function transferNoteDefaults(
  input: TransferNoteDefaultInput,
): Record<'economicContractNo' | 'exportAt' | 'importAt', string> {
  return {
    economicContractNo: input.pickingName,
    exportAt: input.sourceWarehouseName || '',
    importAt: input.destinationWarehouseName || '',
  };
}

export interface TemplateFieldValue {
  readonly isRequired: boolean;
  readonly value: string | null;
  readonly keyLabel: string;
}

/**
 * action_send (l10n_vn_edi_send_wizard.py:23-29): the UserError message when a
 * required template field has no value, one '- label' line per missing field.
 * null means the wizard may send.
 */
export function requiredTemplateFieldsError(lines: readonly TemplateFieldValue[]): string | null {
  const missing = lines.filter((line) => line.isRequired && !line.value);
  if (!missing.length) {
    return null;
  }
  return [
    'The following required fields must be filled in:',
    ...missing.map((line) => `- ${line.keyLabel}`),
  ].join('\n');
}

/**
 * action_send (l10n_vn_edi_send_wizard.py:37-39): the JSON attachment name on
 * the picking: the picking name with '/' replaced by '_', suffixed with
 * '_sinvoice.json'.
 */
export function sinvoiceJsonFileName(pickingName: string): string {
  return `${pickingName.replaceAll('/', '_')}_sinvoice.json`;
}

export interface SendToSinvoiceAction {
  readonly name: 'Send to SInvoice';
  readonly type: 'ir.actions.act_window';
  readonly view_type: 'form';
  readonly view_mode: 'form';
  readonly res_model: 'l10n_vn_edi_viettel_stock.send_wizard';
  readonly res_id: number;
  readonly target: 'new';
}

/**
 * action_l10n_vn_send_to_sinvoice (stock_picking.py:163-171): the window
 * action opening the wizard. The translated name is the English source string.
 */
export function sendToSinvoiceAction(wizardId: number): SendToSinvoiceAction {
  return {
    name: 'Send to SInvoice',
    type: 'ir.actions.act_window',
    view_type: 'form',
    view_mode: 'form',
    res_model: 'l10n_vn_edi_viettel_stock.send_wizard',
    res_id: wizardId,
    target: 'new',
  };
}
