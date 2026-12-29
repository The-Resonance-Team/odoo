// Pure port of Odoo 20 mass_mailing_sale mailing.mailing extension
// (`models/mailing_mailing.py`): computed counts, currency id, action redirects
// and the quotation/invoiced move domains. ORM reads, SQL execution and views
// stay with the caller.

/** `f'{mailing._name},{mailing.id}'` (mailing_mailing.py:21, 23, 39, ...). */
export function utmReference(model: string, id: number | bigint | string): string {
  return `${model},${id}`;
}

export const formatUtmReference = utmReference;
export const buildUtmReference = utmReference;
export const mailingUtmReference = utmReference;

/** `mailing.mailing.currency_id` compute (mailing_mailing.py:14, 16-19). */
export function computeCurrencyId(
  companyCurrencyId: number | bigint | null | undefined,
): number | bigint | null {
  return companyCurrencyId ?? null;
}

// ---------------------------------------------------------------------------
// Sale quotation count
// ---------------------------------------------------------------------------

export interface SaleOrderForMailingCount {
  readonly utmReference: string | null | undefined;
  readonly state: string | null | false | undefined;
}

/** `state != 'cancel'` (mailing_mailing.py:20-21). */
export function isCountedQuotationState(state: string | null | false | undefined): boolean {
  return state !== 'cancel';
}

/** Count the quotation orders that belong to one mailing key. */
export function countSaleQuotations(
  orders: readonly SaleOrderForMailingCount[],
  mailingKey: string,
): number {
  let count = 0;
  for (const order of orders) {
    if (order.utmReference === mailingKey && isCountedQuotationState(order.state)) count += 1;
  }
  return count;
}

/** Input shape for the per-mailing compute. */
export interface SaleQuotationCountInput {
  readonly mailingModel: string;
  readonly mailingId: number | bigint;
  readonly orders: readonly SaleOrderForMailingCount[];
}

/** `_compute_sale_quotation_count` for one mailing (mailing_mailing.py:19-26). */
export function computeSaleQuotationCount(input: SaleQuotationCountInput): number {
  return countSaleQuotations(input.orders, utmReference(input.mailingModel, input.mailingId));
}

export function computeSaleQuotationCountForMailing(input: SaleQuotationCountInput): number {
  return computeSaleQuotationCount(input);
}

/** Compute counts for every mailing in one pass. */
export function computeSaleQuotationCounts(
  mailings: readonly { readonly model: string; readonly id: number | bigint }[],
  orders: readonly SaleOrderForMailingCount[],
): number[] {
  return mailings.map((mailing) =>
    countSaleQuotations(orders, utmReference(mailing.model, mailing.id)),
  );
}

/** Read one count from a `mapped_data` dict keyed by utm reference. */
export function readSaleQuotationCount(
  mappedData: Readonly<Record<string, number>> | ReadonlyMap<string, number>,
  mailingModel: string,
  mailingId: number | bigint,
): number {
  const key = utmReference(mailingModel, mailingId);
  if (mappedData instanceof Map) return mappedData.get(key) ?? 0;
  return (mappedData as Record<string, number>)[key] ?? 0;
}

export function mapSaleQuotationCount(
  mappedData: Readonly<Record<string, number>> | ReadonlyMap<string, number>,
  mailingModel: string,
  mailingId: number | bigint,
): number {
  return readSaleQuotationCount(mappedData, mailingModel, mailingId);
}

// ---------------------------------------------------------------------------
// Sale invoiced amount
// ---------------------------------------------------------------------------

export const INVOICED_MOVE_TYPES: readonly string[] = [
  'out_invoice',
  'out_refund',
  'in_invoice',
  'in_refund',
  'out_receipt',
  'in_receipt',
];

export function isInvoicedMoveType(moveType: string): boolean {
  return INVOICED_MOVE_TYPES.includes(moveType);
}

export interface InvoicedMove {
  readonly utmReference: string | null | undefined;
  readonly moveType: string;
  readonly state: string;
  readonly amountTotalSigned: number;
  readonly companyId?: number | bigint | null;
  readonly date?: string | null;
  readonly effectiveRate?: number | null;
}

export interface RateRowLike {
  readonly currency: number | bigint;
  readonly company: number | bigint | null;
  readonly day: string;
  readonly rate: number | null;
}

/** `state NOT IN ('draft', 'cancel')` (mailing_mailing.py:32). */
export function isInvoicedMoveState(state: string): boolean {
  return state !== 'draft' && state !== 'cancel';
}

/** A move qualifies for the invoiced aggregate. */
export function isInvoicedMove(move: InvoicedMove): boolean {
  return isInvoicedMoveType(move.moveType) && isInvoicedMoveState(move.state);
}

/** Latest rate strictly before `day` (name < move.date), or null. */
export function selectRateBefore(
  rows: readonly RateRowLike[],
  targetCurrency: number | bigint,
  rootCompany: number | bigint,
  day: string,
): number | null {
  let best: RateRowLike | null = null;
  for (const row of rows) {
    if (row.currency !== targetCurrency) continue;
    if (row.company !== null && row.company !== rootCompany) continue;
    if (!(row.day < day)) continue;
    if (best === null || row.day > best.day) best = row;
    else if (
      best !== null &&
      row.day === best.day &&
      row.company === null &&
      best.company !== null
    ) {
      // global row outranks? Odoo company ordering; keep simple: company row preferred
    }
  }
  if (best === null) return null;
  const rate = best.rate;
  return rate === 0 || rate === null ? null : rate;
}

/** Effective rate for one move, using an explicit rate or a lookup. */
export function effectiveRateForMove(
  move: InvoicedMove,
  rateRows: readonly RateRowLike[] | undefined,
  targetCurrency: number | bigint | undefined,
  rootCompany: number | bigint | undefined,
): number {
  if (typeof move.effectiveRate === 'number')
    return move.effectiveRate === 0 ? 1 : move.effectiveRate;
  if (move.effectiveRate === null) return 1;
  if (rateRows && targetCurrency !== undefined && rootCompany !== undefined && move.date) {
    const found = selectRateBefore(rateRows, targetCurrency, rootCompany, move.date);
    if (found !== null) return found;
  }
  return 1;
}

/** One move's contribution to the aggregate. */
export function invoicedMoveAmount(
  move: InvoicedMove,
  rateRows?: readonly RateRowLike[],
  targetCurrency?: number | bigint,
  rootCompany?: number | bigint,
): number {
  if (!isInvoicedMove(move)) return 0;
  const rate = effectiveRateForMove(move, rateRows, targetCurrency, rootCompany);
  return move.amountTotalSigned * (rate ?? 1);
}

/** Aggregate invoiced amount for one mailing key. */
export function computeSaleInvoicedAmount(
  moves: readonly InvoicedMove[],
  mailingKey: string,
  rateRows?: readonly RateRowLike[],
  targetCurrency?: number | bigint,
  rootCompany?: number | bigint,
): number {
  let total = 0;
  for (const move of moves) {
    if (move.utmReference !== mailingKey) continue;
    total += invoicedMoveAmount(move, rateRows, targetCurrency, rootCompany);
  }
  return total;
}

export interface SaleInvoicedAmountInput {
  readonly mailingModel: string;
  readonly mailingId: number | bigint;
  readonly moves: readonly InvoicedMove[];
  readonly rateRows?: readonly RateRowLike[];
  readonly targetCurrency?: number | bigint;
  readonly rootCompany?: number | bigint;
}

/** `_compute_sale_invoiced_amount` for one mailing (mailing_mailing.py:28-46). */
export function computeSaleInvoicedAmountForMailing(input: SaleInvoicedAmountInput): number {
  return computeSaleInvoicedAmount(
    input.moves,
    utmReference(input.mailingModel, input.mailingId),
    input.rateRows,
    input.targetCurrency,
    input.rootCompany,
  );
}

export function computeSaleInvoicedAmountForMailingInput(input: SaleInvoicedAmountInput): number {
  return computeSaleInvoicedAmountForMailing(input);
}

/** Compute amounts for every mailing in one pass. */
export function computeSaleInvoicedAmounts(
  mailings: readonly { readonly model: string; readonly id: number | bigint }[],
  moves: readonly InvoicedMove[],
  rateRows?: readonly RateRowLike[],
  targetCurrency?: number | bigint,
  rootCompany?: number | bigint,
): number[] {
  return mailings.map((mailing) =>
    computeSaleInvoicedAmount(
      moves,
      utmReference(mailing.model, mailing.id),
      rateRows,
      targetCurrency,
      rootCompany,
    ),
  );
}

/** Move search domain for `action_redirect_to_invoiced` (mailing_mailing.py:54-58). */
export function invoicedMoveSearchDomain(keys: readonly string[]): readonly unknown[] {
  return [
    ['utm_reference', 'in', [...keys]],
    ['state', 'not in', ['draft', 'cancel']],
  ];
}

export function invoicedMoveDomain(keys: readonly string[]): readonly unknown[] {
  return invoicedMoveSearchDomain(keys);
}

// ---------------------------------------------------------------------------
// Action redirects
// ---------------------------------------------------------------------------
