// Port of the restaurant preparation printing data
// (odoo-old/addons/pos_restaurant/static/src/app/utils/printer/generate_printer_data.js,
// receipt/pos_order_receipt.py and the course ticket payload of
// services/pos_store.js). Building the actual ticket and sending it to a
// printer stay with the caller.

export interface ReceiptLike {
  extra_data: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Table and floor names added to every restaurant receipt: the table number
 * (or false) and the floor name (or false).
 */
export function preparationExtraData(
  tableNumber: number | null | undefined,
  floorName: string | null | undefined,
): { table_name: number | false; floor_name: string | false } {
  return {
    table_name: tableNumber || false,
    floor_name: floorName || false,
  };
}

export interface RestaurantReceiptContext {
  isRestaurant: boolean;
  tableNumber: number | null | undefined;
  floorName: string | null | undefined;
}

/**
 * Set table/floor common data on one receipt. Returns a new receipt; the
 * input is left untouched.
 */
export function setRestaurantReceiptCommonData<T extends ReceiptLike>(
  receipt: T,
  context: RestaurantReceiptContext,
): T {
  if (!context.isRestaurant) {
    return receipt;
  }
  return {
    ...receipt,
    extra_data: {
      ...receipt.extra_data,
      ...preparationExtraData(context.tableNumber, context.floorName),
    },
  };
}

/**
 * The preparation receipts: every receipt gets the table/floor data, and a
 * receipt with a table name loses its order label.
 */
export function preparePreparationReceipts<T extends ReceiptLike>(
  receipts: readonly T[],
  context: RestaurantReceiptContext,
): T[] {
  if (!context.isRestaurant) {
    return [...receipts];
  }
  return receipts.map((receipt) => {
    const data = setRestaurantReceiptCommonData(receipt, context);
    if (data.extra_data.table_name) {
      return { ...data, extra_data: { ...data.extra_data, order_label: false } };
    }
    return data;
  });
}

/** The course-ticket change payload fields built when firing a course. */
export function courseTicketChange(input: {
  courseName: string;
  showItems: boolean;
  lineCount: number;
}): {
  noteUpdateTitle: string;
  printNoteUpdateData: boolean;
  noteUpdateCount: number;
  quantity: number;
  categoryCount: unknown[];
  addedQuantity: unknown[];
  removedQuantity: unknown[];
} {
  return {
    quantity: 0,
    categoryCount: [],
    addedQuantity: [],
    removedQuantity: [],
    noteUpdateCount: input.lineCount,
    noteUpdateTitle: `${input.courseName} fired`,
    printNoteUpdateData: input.showItems,
  };
}
