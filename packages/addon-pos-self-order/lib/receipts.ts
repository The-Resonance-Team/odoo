// Pure receipt/printer/backend decisions from the self-order overrides.
// Sources: odoo-old/addons/pos_self_order/static/src/overrides/utils/printer/generate_printer_data.js;
// overrides/services/pos_ticket_printer_plugin.js;
// overrides/screens/ticket_screen/ticket_screen.js;
// overrides/order_tracker_dropdown/order_tracker_dropdown.js;
// overrides/screens/product_screen/control_buttons/control_buttons.js;
// pages/confirmation_page/confirmation_page.js:127-166,182-198.

export interface PreparationReceipt {
  readonly extra_data: Readonly<Record<string, unknown>>;
  readonly order: {
    readonly source?: string | false | null;
    readonly table_stand_number?: string | number | false | null;
    readonly table_id?: number | false | null;
    readonly floating_order_name?: string | false | null;
  };
}

/** `generateReceiptData` override (generate_printer_data.js:9-13). */
export function applySelfOrderReceiptCondition<T extends Readonly<Record<string, unknown>>>(
  conditions: T,
  orderSource: string | false | null | undefined,
): T & { readonly from_self: boolean } {
  return { ...conditions, from_self: ['mobile', 'kiosk'].includes(String(orderSource)) };
}

/** `generatePreparationData` override (generate_printer_data.js:14-35). */
export function applyPreparationReceiptSelfOrder<T extends PreparationReceipt>(
  receipt: T,
  translate: (message: string, value?: string | number) => string = (message, value) =>
    value === undefined ? message : message.replace('%s', String(value)),
): T {
  const source = receipt.order.source;
  if (source !== 'mobile' && source !== 'kiosk') return receipt;
  const extraData: Record<string, unknown> = { ...receipt.extra_data };
  extraData.prefix = translate(source === 'mobile' ? 'Self Order' : 'Kiosk Order');
  if (receipt.order.table_stand_number) {
    extraData.order_label = translate('Table Tracker %s', receipt.order.table_stand_number);
  } else if (!receipt.order.table_id) {
    extraData.order_label = receipt.order.floating_order_name || false;
  }
  return { ...receipt, extra_data: extraData };
}

/** `printOrderChanges` language branch (pos_ticket_printer_plugin.js:18-54). */
export function printOrderChangesUsesServer(currentLang: string, defaultUserLang: string): boolean {
  return currentLang !== defaultUserLang;
}

/** `printServerGeneratedOrderChanges` printer split (pos_ticket_printer_plugin.js:44-49). */
export function splitPrintersForServer<T extends { readonly paper_size?: string }>(
  printers: readonly T[],
): { readonly serverPrinters: T[]; readonly kioskPrinters: T[] } {
  return {
    serverPrinters: printers.filter((printer) => printer.paper_size === '80'),
    kioskPrinters: printers.filter((printer) => printer.paper_size !== '80'),
  };
}

/** Empty server receipt images force one fallback (plugin:69-74). */
export function serverReceiptImagesNeedFallback(images: unknown): boolean {
  return Array.isArray(images) && images.length === 0;
}

/** `base64ToCanvas` width aligned to a multiple of 8 (plugin:88-95). */
export function base64CanvasWidth(width: number): number {
  return width - (width % 8);
}

/** Ticket screen self-order status (ticket_screen.js:6-22). */
export function getTicketSelfOrderStatus(
  order: {
    readonly source: string;
    readonly state: string;
    readonly finalized: boolean;
    readonly hasAccountMove: boolean;
  },
  baseStatus: string,
): string {
  if (order.source !== 'kiosk' && order.source !== 'mobile') return baseStatus;
  if (order.state === 'cancel') return 'Cancelled';
  if (order.finalized) return order.hasAccountMove ? 'Invoiced' : 'Paid';
  return 'Ongoing';
}

/** Ticket screen table tag fallback (ticket_screen.js:23-25). */
export function getTicketTableTag(
  baseTableTag: string | number | false | null | undefined,
  selfOrderingTableNumber: string | number | false | null | undefined,
): string | number | false | null | undefined {
  return baseTableTag || selfOrderingTableNumber;
}

/** Order tracker external summary self-order counts (order_tracker_dropdown.js:30-54). */
export function selfOrderTrackerCounts(
  orders: readonly { readonly source: string; readonly state: string }[],
): { readonly ongoing: number; readonly done: number } {
  return {
    ongoing: orders.filter((order) => order.source === 'mobile' && order.state === 'draft').length,
    done: orders.filter(
      (order) => order.source === 'mobile' && ['paid', 'done'].includes(order.state),
    ).length,
  };
}
export function selfOrderTrackerIsChecked(activeSnoozeId: unknown): boolean {
  return !activeSnoozeId;
}
export function updateSelfCountdownValue(countdown: string): string {
  return countdown.split(':').slice(0, 2).join(':');
}

/** Product screen dynamic QR button visibility (control_buttons.js:8-14). */
export function showDynamicQrButton(input: {
  readonly modulePosRestaurant: boolean;
  readonly mode: string;
  readonly serviceMode: string;
}): boolean {
  return input.modulePosRestaurant && input.mode === 'mobile' && input.serviceMode === 'dynamic_qr';
}

/** Confirmation page printing language reset (confirmation_page.js:190-205). */
export function kioskPrintingLanguageReset(input: {
  readonly defaultLanguageCode?: string | null;
  readonly currentLanguageCode?: string | null;
  readonly mode: string;
}): boolean {
  return Boolean(
    input.defaultLanguageCode &&
    input.currentLanguageCode !== input.defaultLanguageCode &&
    input.mode === 'kiosk',
  );
}

/** PosOpenUIButton kiosk visibility (pos_open_ui_button.js:13-24). */
export function hideOpenUiButtonForKiosk(mode: string | undefined | null): boolean {
  return mode === 'kiosk';
}

/** Qr stands backend form submission precondition (qr_order_button.js:18-24). */
export function shouldSubmitQrStandsForm(
  userData:
    | {
        readonly success?: boolean;
        readonly redirect_url?: string;
      }
    | null
    | undefined,
): boolean {
  return Boolean(userData && userData.success && userData.redirect_url);
}
