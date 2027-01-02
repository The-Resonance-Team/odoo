// Odoo 20 sale_order_line.py:1151-1156,1173-1193,2374-2380.
// Canonical, duplicate-free line handles and resolved query/date facts are caller-owned.
export interface SaleDeliveredLine {
  readonly id: bigint | false;
  readonly originId: bigint | false;
  readonly qtyDeliveredMethod: string | false;
  readonly isExpense: boolean;
  readonly reinvoicePolicy: string | false;
  readonly qtyDelivered: number;
}

export interface SaleDeliveredInput {
  readonly lines: readonly SaleDeliveredLine[];
  readonly analyticQtyById: ReadonlyMap<bigint | false, number>;
}

export interface SaleDeliveredAtDateInput extends SaleDeliveredInput {
  readonly isPast: boolean;
}

export interface SaleDeliveredState {
  readonly prepared: ReadonlyMap<SaleDeliveredLine, number> | null;
  readonly assignments: ReadonlyMap<SaleDeliveredLine, number>;
}

function prepare(input: SaleDeliveredInput): Map<SaleDeliveredLine, number> {
  const selected = input.lines.filter(
    (line) =>
      line.qtyDeliveredMethod === 'analytic' ||
      (!line.isExpense && line.reinvoicePolicy !== 'no' && line.qtyDeliveredMethod !== 'manual'),
  );
  const source = input.analyticQtyById;
  const prepared = new Map<SaleDeliveredLine, number>();
  for (const line of selected) {
    const id = line.id || line.originId;
    prepared.set(line, source.get(id) ?? 0);
  }
  return prepared;
}

export function prepareSaleLineDeliveredQty(
  input: SaleDeliveredInput,
): ReadonlyMap<SaleDeliveredLine, number> {
  return prepare(input);
}

// Indexed defaultdict access inserts +0 locally, never into the supplied source map.
function indexed(prepared: Map<SaleDeliveredLine, number>, line: SaleDeliveredLine): number {
  if (!prepared.has(line)) prepared.set(line, 0);
  return prepared.get(line)!;
}

export function computeSaleLineQtyDelivered(input: SaleDeliveredInput): SaleDeliveredState {
  const prepared = prepare(input);
  const assignments = new Map<SaleDeliveredLine, number>();
  for (const line of input.lines) {
    // Python numbers: both zeros are false, but NaN is true.
    if (line.qtyDelivered === 0 || prepared.has(line)) {
      assignments.set(line, indexed(prepared, line));
    }
  }
  return { prepared, assignments };
}

export function computeSaleLineQtyDeliveredAtDate(
  input: SaleDeliveredAtDateInput,
): SaleDeliveredState {
  if (!input.isPast) {
    const assignments = new Map<SaleDeliveredLine, number>();
    for (const line of input.lines) assignments.set(line, line.qtyDelivered);
    return { prepared: null, assignments };
  }
  const prepared = prepare(input);
  const assignments = new Map<SaleDeliveredLine, number>();
  for (const line of input.lines) assignments.set(line, indexed(prepared, line));
  return { prepared, assignments };
}
