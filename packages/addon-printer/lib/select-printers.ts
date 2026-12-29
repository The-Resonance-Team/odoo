// Odoo 20 source: odoo-old/addons/printer/wizard/select_printers_wizard.py
//   _name/_description  :7-9
//   printer_ids domain  :11-14
//   do_not_ask_again    :15-21
// Odoo 20 source: odoo-old/addons/printer/models/ir_actions_report.py
//   get_select_printer_wizard :123-159

/** Odoo `select.printers.wizard.do_not_ask_again` default (Boolean). */
export const DEFAULT_DO_NOT_ASK_AGAIN = false;

export type CachedPrinter = {
  id: number;
};

export type CachedPrinterSettings = {
  selectedPrinters?: readonly CachedPrinter[];
};

/**
 * Odoo `get_select_printer_wizard` cached-printer filter.
 *
 * Only cached printer ids that are still linked to the report
 * (`availablePrinterIds`) are kept, preserving the available-printer order.
 * A missing or malformed cache yields no selection.
 */
export function filterCachedPrinterIds(
  cached: CachedPrinterSettings | null | undefined,
  availablePrinterIds: readonly number[],
): number[] {
  const selected = new Set<number>();
  for (const printer of cached?.selectedPrinters ?? []) {
    if (typeof printer?.id === 'number') {
      selected.add(printer.id);
    }
  }
  return availablePrinterIds.filter((id) => selected.has(id));
}
