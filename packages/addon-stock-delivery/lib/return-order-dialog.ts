// Pure ports of the stock_delivery return order dialog patch.
// Source: odoo-old/addons/stock_delivery/static/src/return_order_dialog/
// return_order_dialog.js (pinned 67611077d3ee).
// The browser dialog, its props and window.open stay with the caller.

export interface ReturnDialogLine {
  readonly pickingId: bigint;
  readonly shippingLabelUrl: string | null;
}

/**
 * `_getShippingLabelUrl`: the first line's shipping label URL, only when every
 * selected line belongs to the same picking.
 */
export function getShippingLabelUrl(selectedLines: readonly ReturnDialogLine[]): string | null {
  const firstPickingId = selectedLines[0]?.pickingId;
  const allLinesFromSamePicking = selectedLines.every((line) => line.pickingId === firstPickingId);
  return allLinesFromSamePicking ? (selectedLines[0]?.shippingLabelUrl ?? null) : null;
}

export interface ReturnLabelDialogProps {
  readonly cancelLabel: string;
  readonly cancel: { readonly kind: 'openUrl'; readonly url: string } | null;
  readonly [key: string]: unknown;
}

/**
 * `_getReturnLabelDialogProps`: with a shipping label the cancel button is
 * replaced by a "Download Shipping Label" that opens the label URL in a new
 * tab; otherwise the props are unchanged. The translated label is the
 * caller's.
 */
export function planReturnLabelDialogProps(
  baseProps: ReturnLabelDialogProps,
  shippingLabelUrl: string | null,
  downloadLabel: string,
): ReturnLabelDialogProps {
  if (!shippingLabelUrl) return { ...baseProps };
  return {
    ...baseProps,
    cancelLabel: downloadLabel,
    cancel: { kind: 'openUrl', url: shippingLabelUrl },
  };
}

export interface ReturnLabelInfoProps {
  readonly hasShippingLabel: boolean;
}

/** `_getReturnLabelInfoProps`: adds whether a shipping label is available. */
export function planReturnLabelInfoProps(
  baseProps: Readonly<Record<string, unknown>>,
  shippingLabelUrl: string | null,
): Readonly<Record<string, unknown>> & ReturnLabelInfoProps {
  return { ...baseProps, hasShippingLabel: Boolean(shippingLabelUrl) };
}
