// labeled_field_short_labels.js (:5-13): the entries sale_margin adds to the
// sale short-label map. The patch of the browser service and the _t
// translation stay the caller's.

export interface MarginShortLabels {
  readonly margin: string;
  readonly margin_percent: string;
}

/** getShortLabels: the margin entries merged after the sale labels. */
export function marginShortLabels(): MarginShortLabels {
  return { margin: 'M:', margin_percent: 'M%:' };
}
