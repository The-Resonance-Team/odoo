// Pure sale.order domain and date decisions of sale_loyalty:
// _get_program_domain (sale_order.py:800-820), _get_trigger_domain
// (:822-842), _get_program_timezone (:844-851) and
// _get_confirmed_tx_create_date (:853-870). The loyalty.program /
// loyalty.rule records and the ORM domain evaluation stay with the caller.

/** The loyalty.program fields the program domain checks. */
export interface ProgramDomainFields {
  readonly active: boolean;
  readonly saleOk: boolean;
  /** loyalty.program._check_company_domain([company_id, company_id.parent_id]). */
  readonly companyMatches: boolean;
  readonly pricelistIds: readonly bigint[];
  readonly orderPricelistId: bigint | null;
  /** fields.Date values as 'YYYY-MM-DD'; null is Odoo's False. */
  readonly dateFrom: string | null;
  readonly dateTo: string | null;
}

/** The loyalty.rule and its program fields the trigger domain checks. */
export interface TriggerDomainFields {
  readonly active: boolean;
  readonly programSaleOk: boolean;
  readonly companyMatches: boolean;
  readonly programPricelistIds: readonly bigint[];
  readonly orderPricelistId: bigint | null;
  readonly programDateFrom: string | null;
  readonly programDateTo: string | null;
}

function inDateWindow(from: string | null, to: string | null, today: string): boolean {
  return (from === null || from <= today) && (to === null || to >= today);
}

/**
 * _get_program_domain: active, sale_ok, company, pricelist (an empty
 * many2many or the order's pricelist) and date_from <= today <= date_to.
 */
export function isProgramApplicable(program: ProgramDomainFields, today: string): boolean {
  if (!program.active || !program.saleOk || !program.companyMatches) return false;
  if (program.pricelistIds.length > 0) {
    if (
      program.orderPricelistId === null ||
      !program.pricelistIds.includes(program.orderPricelistId)
    ) {
      return false;
    }
  }
  return inDateWindow(program.dateFrom, program.dateTo, today);
}

/**
 * _get_trigger_domain: active rule, sale_ok program, company, pricelist and
 * the program date window. Unlike the program domain it does not check
 * program.active; _try_apply_code checks that separately.
 */
export function isTriggerApplicable(rule: TriggerDomainFields, today: string): boolean {
  if (!rule.active || !rule.programSaleOk || !rule.companyMatches) return false;
  if (rule.programPricelistIds.length > 0) {
    if (
      rule.orderPricelistId === null ||
      !rule.programPricelistIds.includes(rule.orderPricelistId)
    ) {
      return false;
    }
  }
  return inDateWindow(rule.programDateFrom, rule.programDateTo, today);
}

/**
 * _get_program_timezone: the company partner timezone, else the
 * loyalty.timezone configuration parameter, else UTC.
 */
export function selectProgramTimezone(input: {
  readonly companyPartnerTimezone: string | null;
  readonly configParameter: string | null;
}): string {
  return input.companyPartnerTimezone || input.configParameter || 'UTC';
}

/** The calendar date of an instant in a timezone, as Odoo's date string. */
export function dateInTimezone(instant: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * _get_confirmed_tx_create_date: the earliest confirmed transaction's
 * creation date in the program timezone, or today when none is confirmed.
 */
export function computeConfirmedTransactionDate(input: {
  readonly transactionDates: readonly Date[];
  readonly timezone: string;
  readonly now: Date;
}): string {
  if (input.transactionDates.length === 0) {
    return dateInTimezone(input.now, input.timezone);
  }
  const earliest = input.transactionDates.reduce((min, date) => (date < min ? date : min));
  return dateInTimezone(earliest, input.timezone);
}

/** The usage-limit guard of _try_apply_code (:1798-1799). */
export function isProgramUsageLimitReached(input: {
  readonly limitUsage: boolean;
  readonly totalOrderCount: number;
  readonly maxUsage: number;
}): boolean {
  return input.limitUsage && input.totalOrderCount >= input.maxUsage;
}
