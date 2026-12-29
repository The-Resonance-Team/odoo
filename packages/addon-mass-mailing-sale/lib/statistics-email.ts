// Pure port of Odoo 20 mass_mailing_sale mailing.mailing extension:
//   `_prepare_statistics_email_values` (mailing_mailing.py:87-103)
// and `tools.misc.format_decimalized_amount` / `format_decimalized_number`.

export interface CurrencyLike {
  readonly symbol?: string | null;
  readonly position?: 'before' | 'after' | string | null;
}

/** `tools.misc.format_decimalized_number` (misc.py:1563-1586). */
export function formatDecimalizedNumber(number: number, decimal: number = 1): string {
  let value = number;
  const units = ['', 'k', 'M', 'G'];
  for (const unit of units) {
    if (Math.abs(value) < 1000.0) {
      return `${round(value, decimal)}${unit}`;
    }
    value /= 1000.0;
  }
  return `${round(value, decimal)}T`;
}

function round(value: number, decimal: number): string {
  const factor = 10 ** decimal;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  // %g-like: drop trailing zeros
  if (decimal <= 0) return String(Math.trunc(rounded));
  let text = rounded.toFixed(decimal);
  text = text.replace(/\.?0+$/, '');
  return text;
}

/** `tools.misc.format_decimalized_amount` (misc.py:1588-1604). */
export function formatDecimalizedAmount(amount: number, currency?: CurrencyLike | null): string {
  const formatted = formatDecimalizedNumber(amount);
  if (!currency) return formatted;
  const symbol = currency.symbol ?? '';
  const position = currency.position ?? 'before';
  if (position === 'before') return `${symbol}${formatted}`;
  return `${formatted} ${symbol}`.trim();
}

export interface StatisticsEmailValues {
  readonly [key: string]: unknown;
}

/** Input for `_prepare_statistics_email_values`. */
export interface PrepareStatisticsEmailValuesInput {
  readonly baseValues: StatisticsEmailValues;
  readonly userId: number | bigint | null | false | undefined;
  readonly saleQuotationCount: number;
  readonly saleInvoicedAmount: number;
  readonly currency: CurrencyLike | null | undefined;
}

/**
 * `_prepare_statistics_email_values` (mailing_mailing.py:87-103). Returns a new
 * values object; the base values are not mutated. When there is no user_id the
 * base values are returned unchanged.
 */
export function prepareStatisticsEmailValues(
  input: PrepareStatisticsEmailValuesInput,
): StatisticsEmailValues {
  const values: StatisticsEmailValues = deepClone(input.baseValues);
  if (!input.userId) return values;

  const formattedAmount = formatDecimalizedAmount(input.saleInvoicedAmount, input.currency ?? null);

  const kpiData = (values as { kpi_data?: unknown[] }).kpi_data;
  if (
    Array.isArray(kpiData) &&
    kpiData.length > 1 &&
    typeof kpiData[1] === 'object' &&
    kpiData[1] !== null
  ) {
    const entry = kpiData[1] as Record<string, unknown>;
    entry.kpi_col2 = { value: input.saleQuotationCount, col_subtitle: 'QUOTATIONS' };
    entry.kpi_col3 = { value: formattedAmount, col_subtitle: 'INVOICED' };
    entry.kpi_name = 'sale';
  }
  return values;
}

export function computeStatisticsEmailValues(
  input: PrepareStatisticsEmailValuesInput,
): StatisticsEmailValues {
  return prepareStatisticsEmailValues(input);
}

export function prepareStatisticsEmail(
  input: PrepareStatisticsEmailValuesInput,
): StatisticsEmailValues {
  return prepareStatisticsEmailValues(input);
}

function deepClone<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => deepClone(item)) as unknown as T;
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>)) {
    result[key] = deepClone((value as Record<string, unknown>)[key]);
  }
  return result as T;
}
