// Pure port of the Odoo 20 `product_margin` compute arithmetic
// (`models/product_product.py`). The SQL queries, the ORM compute wiring and
// the wizard stay out of scope; the aggregates below are the query rows and
// the functions repeat Odoo's operation order and Python truthiness.
//
// Sources:
//   odoo-old/addons/product_margin/models/product_product.py:51-55,119-219

import { pythonSum } from '@odoo/pkg-tax/python-sum';

export interface ProductMarginContext {
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly invoiceState?: string;
  /** `force_company` when the context carries it. */
  readonly forceCompanyId?: number;
  /** env.company.id, used when force_company is absent. */
  readonly currentCompanyId?: number;
}

export interface ProductMarginContextValues {
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly invoiceState: string;
  readonly companyId: number | null;
}

/** The context reads of the compute (`:126-130,147-150`); `today` is `time.strftime`'s day. */
export function computeMarginContext(
  context: ProductMarginContext,
  today: string,
): ProductMarginContextValues {
  const year = today.slice(0, 4);
  return {
    dateFrom: context.dateFrom ?? `${year}-01-01`,
    dateTo: context.dateTo ?? `${year}-12-31`,
    invoiceState: context.invoiceState ?? 'open_paid',
    companyId: context.forceCompanyId ?? context.currentCompanyId ?? null,
  };
}

export interface InvoiceStateFilters {
  readonly states: readonly string[];
  readonly paymentStates: readonly string[];
}

/**
 * The `states`/`payment_states` of the two queries (`:136-146`). For any other
 * invoice state Odoo passes `(None,)`, and SQL `IN (NULL)` matches nothing, so
 * the empty tuple below is equivalent.
 */
export function invoiceStateFilters(invoiceState: string): InvoiceStateFilters {
  switch (invoiceState) {
    case 'paid':
      return { states: ['posted'], paymentStates: ['in_payment', 'paid', 'reversed'] };
    case 'open_paid':
      return {
        states: ['posted'],
        paymentStates: ['not_paid', 'in_payment', 'paid', 'reversed', 'partial'],
      };
    case 'draft_open_paid':
      return {
        states: ['posted', 'draft'],
        paymentStates: ['not_paid', 'in_payment', 'paid', 'reversed', 'partial'],
      };
    default:
      return { states: [], paymentStates: [] };
  }
}

/** One product's row from a margin query (`avg_unit_price`, `num_qty`, `total`, `sale_expected`). */
export interface ProductMarginQueryRow {
  readonly avgUnitPrice: number | null;
  readonly numQty: number | null;
  readonly total: number | null;
  readonly saleExpected: number | null;
}

export interface ProductMarginComputeInput {
  readonly productId: number;
  /** `product.standard_price`. */
  readonly standardPrice: number;
  /** The customer invoice query row, null when the product has none. */
  readonly sale: ProductMarginQueryRow | null;
  /** The vendor bill query row, null when the product has none. */
  readonly purchase: ProductMarginQueryRow | null;
}

export interface ProductMarginValues {
  readonly productId: number;
  readonly turnover: number;
  readonly saleAvgPrice: number;
  readonly purchaseAvgPrice: number;
  readonly saleNumInvoiced: number;
  readonly purchaseNumInvoiced: number;
  readonly salesGap: number;
  readonly purchaseGap: number;
  readonly totalCost: number;
  readonly saleExpected: number;
  readonly normalCost: number;
  readonly totalMargin: number;
  readonly expectedMargin: number;
  readonly totalMarginRate: number;
  readonly expectedMarginRate: number;
}

/** Python truthiness of a float: only 0.0 (and -0.0) is false; NaN is true. */
function isTruthy(value: number | null | undefined): value is number {
  return value !== null && value !== undefined && value !== 0;
}

/** `value and value or 0.0`. */
function orZero(value: number | null): number {
  return isTruthy(value) ? value : 0.0;
}

/** `condition and value or fallback`. */
function andOr(condition: number | null, value: number, fallback: number): number {
  return isTruthy(condition) && isTruthy(value) ? value : fallback;
}

/** `_compute_product_margin_fields_values` (`:119-219`): the sale row, then the purchase row, then the product loop. */
export function computeProductMargin(input: ProductMarginComputeInput): ProductMarginValues {
  const sale = input.sale;
  const purchase = input.purchase;

  const saleAvgPrice = orZero(sale?.avgUnitPrice ?? null);
  const saleNumInvoiced = orZero(sale?.numQty ?? null);
  const turnover = orZero(sale?.total ?? null);
  const saleExpected = orZero(sale?.saleExpected ?? null);
  const salesGap = saleExpected - turnover;
  let totalMargin = turnover;
  let expectedMargin = saleExpected;
  let totalMarginRate = andOr(turnover, (totalMargin * 100) / turnover, 0.0);
  let expectedMarginRate = andOr(saleExpected, (expectedMargin * 100) / saleExpected, 0.0);

  const purchaseAvgPrice = orZero(purchase?.avgUnitPrice ?? null);
  const purchaseNumInvoiced = orZero(purchase?.numQty ?? null);
  const totalCost = orZero(purchase?.total ?? null);
  totalMargin = turnover - totalCost;
  totalMarginRate = andOr(turnover, (totalMargin * 100) / turnover, 0.0);

  const normalCost = input.standardPrice * purchaseNumInvoiced;
  const purchaseGap = normalCost - totalCost;
  expectedMargin = saleExpected - normalCost;
  expectedMarginRate = andOr(saleExpected, (expectedMargin * 100) / saleExpected, 0.0);

  return {
    productId: input.productId,
    turnover,
    saleAvgPrice,
    purchaseAvgPrice,
    saleNumInvoiced,
    purchaseNumInvoiced,
    salesGap,
    purchaseGap,
    totalCost,
    saleExpected,
    normalCost,
    totalMargin,
    expectedMargin,
    totalMarginRate,
    expectedMarginRate,
  };
}

const SPECIAL_SUM_FIELDS = [
  'turnover',
  'sale_avg_price',
  'sale_num_invoiced',
  'purchase_num_invoiced',
  'sales_gap',
  'purchase_gap',
  'total_cost',
  'sale_expected',
  'normal_cost',
  'total_margin',
  'expected_margin',
  'total_margin_rate',
  'expected_margin_rate',
] as const;

/** `_SPECIAL_SUM_AGGREGATES` (`:51-55`): the non-stored fields the XML aggregates by sum. */
export const SPECIAL_SUM_AGGREGATES: ReadonlySet<string> = new Set(
  SPECIAL_SUM_FIELDS.map((name) => `${name}:sum`),
);

export function isSpecialSumAggregate(spec: string): boolean {
  return SPECIAL_SUM_AGGREGATES.has(spec);
}

/** `sum(records.mapped(field_name))`: CPython 3.12's compensated sum of a float field. */
export function sumSpecialAggregate(
  fieldName: string,
  records: readonly Readonly<Record<string, number | false | null | undefined>>[],
): number {
  return pythonSum(
    records.map((record) => {
      const value = record[fieldName];
      return typeof value === 'number' ? value : 0;
    }),
  );
}

/**
 * The `other.insert(index, sum(...))` loop shared by `_read_group` (`:82-89`) and
 * `_read_grouping_sets` (`:105-115`): each special aggregate is inserted at its
 * spec index, in spec order.
 */
export function insertSpecialAggregates(
  specs: readonly string[],
  row: readonly unknown[],
  recordValues: (fieldName: string) => readonly number[],
): unknown[] {
  const result = [...row];
  specs.forEach((spec, index) => {
    if (!SPECIAL_SUM_AGGREGATES.has(spec)) return;
    const fieldName = spec.split(':')[0]!;
    result.splice(index, 0, pythonSum(recordValues(fieldName)));
  });
  return result;
}
