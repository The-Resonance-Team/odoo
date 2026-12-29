// Odoo 20 source: odoo-old/addons/printer/models/printer.py
//   _name/_description      :6-7
//   name                    :9
//   ip_address              :10
//   report_ids              :11
//   type selection/default  :12-17
//   _compute_display_name   :19-27

/** Odoo `printer.printer.type` selection values. */
export const PRINTER_TYPES = ['zpl', 'epos'] as const;

export type PrinterType = (typeof PRINTER_TYPES)[number];

/** Odoo `printer.printer.type` labels (selection pairs, in order). */
export const PRINTER_TYPE_LABELS: Readonly<Record<PrinterType, string>> = {
  zpl: 'ZPL',
  epos: 'ePOS',
};

/** Odoo `printer.printer.type` default. */
export const DEFAULT_PRINTER_TYPE: PrinterType = 'zpl';

export type PrinterDisplayNameInput = {
  name: string;
  type: PrinterType;
  /** True when the Odoo context carries `formatted_display_name`. */
  formattedDisplayName?: boolean;
};

/**
 * Odoo `printer.printer._compute_display_name`.
 *
 * With the `formatted_display_name` context the label is
 * `"<TypeLabel> - <name>"`; otherwise the raw name. The type label is
 * resolved from the selection in declaration order.
 */
export function computePrinterDisplayName(input: PrinterDisplayNameInput): string {
  if (input.formattedDisplayName) {
    return `${PRINTER_TYPE_LABELS[input.type]} - ${input.name}`;
  }
  return input.name;
}
