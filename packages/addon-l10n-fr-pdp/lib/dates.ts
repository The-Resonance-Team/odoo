// Pure date helpers of Odoo 20 l10n_fr_pdp: CDAR date parsing, the Flow 10
// date format and the reporting-period windows.
// Source: odoo-old/addons/l10n_fr_pdp/utils/cdar.py:4-26
//         odoo-old/addons/l10n_fr_pdp/models/pdp_flow.py:411-497
//         odoo-old/addons/l10n_fr_pdp/models/pdp_flow_xml_builder.py:700-705
//
// Odoo dates and datetimes are civil values without a timezone, so the port
// uses the repository's 'YYYY-MM-DD' CalendarDate string and a
// 'YYYY-MM-DDTHH:MM:SS' CivilDateTime string instead of JS Date objects.

/** A calendar day in ISO form, 'YYYY-MM-DD'. */
export type CalendarDate = string;

/** A civil date-time in ISO form, 'YYYY-MM-DDTHH:MM:SS'. */
export type CivilDateTime = string;

export interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

export function parseCalendarDate(value: CalendarDate): DateParts {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}; expected YYYY-MM-DD`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}`);
  }
  return { year, month, day };
}

export function makeCalendarDate(year: number, month: number, day: number): CalendarDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDateTime(
  parts: DateParts,
  hour: number,
  minute: number,
  second: number,
): CivilDateTime {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${makeCalendarDate(parts.year, parts.month, parts.day)}T${pad(hour)}:${pad(minute)}:${pad(second)}`;
}

/**
 * _parse_date (cdar.py:10-13): datetime.strptime(text, '%Y%m%d'), rendered as
 * a calendar date. Non-padded strptime forms are not claimed.
 */
export function parseCdarDate(text: string | null | undefined): CalendarDate | null {
  if (text == null) {
    return null;
  }
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(text);
  if (!match) {
    return null;
  }
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  if (
    parts.month < 1 ||
    parts.month > 12 ||
    parts.day < 1 ||
    parts.day > daysInMonth(parts.year, parts.month)
  ) {
    return null;
  }
  return makeCalendarDate(parts.year, parts.month, parts.day);
}

/**
 * _parse_datetime (cdar.py:4-7): datetime.strptime(text, '%Y%m%d%H%M%S').
 * Non-padded strptime forms are not claimed.
 */
export function parseCdarDateTime(text: string | null | undefined): CivilDateTime | null {
  if (text == null) {
    return null;
  }
  const match = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(text);
  if (!match) {
    return null;
  }
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  if (
    parts.month < 1 ||
    parts.month > 12 ||
    parts.day < 1 ||
    parts.day > daysInMonth(parts.year, parts.month) ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }
  return formatDateTime(parts, hour, minute, second);
}

/**
 * _parse_datetime_node (cdar.py:16-26): format '102' is a date moved to noon,
 * '204' is a date-time, any other format is parsed as a date-time. A missing
 * node, missing text or a parse error gives null.
 */
export function parseCdarDateTimeNode(
  text: string | null | undefined,
  format?: string | null,
): CivilDateTime | null {
  if (text == null) {
    return null;
  }
  if (format === '102') {
    const date = parseCdarDate(text);
    return date === null ? null : `${date}T12:00:00`;
  }
  return parseCdarDateTime(text);
}

/**
 * _format_date (pdp_flow_xml_builder.py:700-705): 'YYYYMMDD'. Odoo also
 * accepts a date string through fields.Date.from_string, which the
 * CalendarDate input reproduces.
 */
export function formatFlowDate(date: CalendarDate): string {
  const { year, month, day } = parseCalendarDate(date);
  return `${String(year).padStart(4, '0')}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}`;
}

export type PdpPeriodicity =
  | 'normal_monthly'
  | 'normal_quarterly'
  | 'simplified_monthly'
  | 'simplified_bimonthly';

export type FlowReportType = 'transaction' | 'payment';

export interface PeriodFlowProperties {
  readonly periodStart: CalendarDate;
  readonly periodEnd: CalendarDate;
  readonly duePeriodStart: CalendarDate;
  readonly duePeriodEnd: CalendarDate;
}

export interface PeriodFlowInput {
  readonly periodicity: PdpPeriodicity;
  readonly date: CalendarDate;
  readonly reportType: FlowReportType;
}

function nextMonth(year: number, month: number): { year: number; month: number } {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}

/**
 * _get_period_flow_properties (pdp_flow.py:411-497): the reporting period a
 * date belongs to and the window in which the flow must be sent, by
 * periodicity and report type. Odoo's table is reproduced in its docstring.
 */
export function getPeriodFlowProperties(input: PeriodFlowInput): PeriodFlowProperties {
  const { year, month, day } = parseCalendarDate(input.date);
  const lastMonthDay = daysInMonth(year, month);
  const monthlyPeriod: [CalendarDate, CalendarDate] = [
    makeCalendarDate(year, month, 1),
    makeCalendarDate(year, month, lastMonthDay),
  ];
  const next = nextMonth(year, month);
  const next10th: [CalendarDate, CalendarDate] = [
    makeCalendarDate(next.year, next.month, 10),
    makeCalendarDate(next.year, next.month, 10),
  ];
  const endOfMonthWindowAfter = (end: CalendarDate): [CalendarDate, CalendarDate] => {
    const parts = parseCalendarDate(end);
    const after = nextMonth(parts.year, parts.month);
    return [
      makeCalendarDate(after.year, after.month, 25),
      makeCalendarDate(after.year, after.month, Math.min(30, daysInMonth(after.year, after.month))),
    ];
  };

  if (input.periodicity === 'normal_monthly') {
    if (input.reportType === 'transaction') {
      if (day <= 10) {
        return {
          periodStart: makeCalendarDate(year, month, 1),
          periodEnd: makeCalendarDate(year, month, 10),
          duePeriodStart: makeCalendarDate(year, month, 20),
          duePeriodEnd: makeCalendarDate(year, month, 20),
        };
      }
      if (day <= 20) {
        return {
          periodStart: makeCalendarDate(year, month, 11),
          periodEnd: makeCalendarDate(year, month, 20),
          duePeriodStart: makeCalendarDate(year, month, lastMonthDay),
          duePeriodEnd: makeCalendarDate(year, month, lastMonthDay),
        };
      }
      return {
        periodStart: makeCalendarDate(year, month, 21),
        periodEnd: makeCalendarDate(year, month, lastMonthDay),
        duePeriodStart: makeCalendarDate(next.year, next.month, 10),
        duePeriodEnd: makeCalendarDate(next.year, next.month, 10),
      };
    }
    return {
      periodStart: monthlyPeriod[0],
      periodEnd: monthlyPeriod[1],
      duePeriodStart: next10th[0],
      duePeriodEnd: next10th[1],
    };
  }
  if (input.periodicity === 'normal_quarterly') {
    return {
      periodStart: monthlyPeriod[0],
      periodEnd: monthlyPeriod[1],
      duePeriodStart: next10th[0],
      duePeriodEnd: next10th[1],
    };
  }
  if (input.periodicity === 'simplified_monthly') {
    const [dueStart, dueEnd] = endOfMonthWindowAfter(monthlyPeriod[1]);
    return {
      periodStart: monthlyPeriod[0],
      periodEnd: monthlyPeriod[1],
      duePeriodStart: dueStart,
      duePeriodEnd: dueEnd,
    };
  }
  // simplified_bimonthly: the pair starts on an odd month.
  const startMonth = month - ((month - 1) % 2);
  const periodStart = makeCalendarDate(year, startMonth, 1);
  const secondMonth = nextMonth(year, startMonth);
  const periodEnd = makeCalendarDate(
    secondMonth.year,
    secondMonth.month,
    daysInMonth(secondMonth.year, secondMonth.month),
  );
  const [dueStart, dueEnd] = endOfMonthWindowAfter(periodEnd);
  return { periodStart, periodEnd, duePeriodStart: dueStart, duePeriodEnd: dueEnd };
}
