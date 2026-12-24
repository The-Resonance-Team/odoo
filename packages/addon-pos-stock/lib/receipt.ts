// Pure parts of pos_stock's printer data patch: lot names per receipt line and
// the formatted shipping date in the extra data.

export interface ReceiptLineSource {
  packLotLines: readonly string[];
}

/** `generateLineData`: attach each order line's pack lot lines by index. */
export function attachLotNames<T extends Record<string, unknown>>(
  formattedLines: readonly T[],
  orderLines: readonly ReceiptLineSource[],
): Array<T & { lot_names: readonly string[] }> {
  return formattedLines.map((line, index) => ({
    ...line,
    lot_names: orderLines[index]?.packLotLines ?? [],
  }));
}

/** `generateReceiptData`: the extra data carries the formatted shipping date. */
export function computeReceiptExtraData<T extends Record<string, unknown>>(
  extraData: T,
  formattedShippingDate: string,
): T & { formated_shipping_date: string } {
  return { ...extraData, formated_shipping_date: formattedShippingDate };
}
