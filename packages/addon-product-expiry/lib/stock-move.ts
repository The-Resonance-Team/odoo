// Pure ports of the product_expiry extensions of stock.move.
// Source: odoo-old/addons/product_expiry/models/stock_move.py (pinned
// 67611077d3ee):
//   action_generate_lot_line_vals           :18-34
//   _generate_serial_move_line_commands     :36-45
//   _convert_string_into_field_data         :47-58
//   _get_formating_options                  :60-91
//   _update_reserved_quantity/_get_available_quantity :93-100
// dateutil.parse and the user language lookup stay in the caller.

import { addDays, type OdooDateTime } from './dates';
import { pythonInt } from './common';

/** One vals dict of the lot line generation; the ORM lot command is its id. */
export interface LotLineVals {
  readonly lot_id?: { readonly id: bigint } | null;
  readonly expiration_date?: OdooDateTime | null;
  readonly [field: string]: unknown;
}

export interface GeneratedLotLineValsInput {
  readonly valsList: readonly LotLineVals[];
  readonly productUseExpirationDate: boolean;
  readonly pickingScheduledDate: OdooDateTime | null;
  readonly today: OdooDateTime;
  readonly productExpirationTime: number;
  /** stock.lot expiration dates by id, for the vals that carry a lot. */
  readonly lotExpirationDates: ReadonlyMap<bigint, OdooDateTime | null>;
}

/**
 * `action_generate_lot_line_vals` (:18-34): for an expirable product each
 * generated vals dict takes the existing lot's expiration date, or the given
 * date, or the picking scheduled date (today when unset) plus the product
 * expiration time. Non-expirable products are untouched.
 */
export function computeGeneratedLotLineVals(input: GeneratedLotLineValsInput): LotLineVals[] {
  if (!input.productUseExpirationDate) return [...input.valsList];
  const fromDate = input.pickingScheduledDate ?? input.today;
  const defaultExpirationDate = addDays(fromDate, input.productExpirationTime);
  return input.valsList.map((vals) => {
    if (vals.lot_id) {
      return {
        ...vals,
        expiration_date: input.lotExpirationDates.get(vals.lot_id.id) ?? null,
      };
    }
    return { ...vals, expiration_date: vals.expiration_date || defaultExpirationDate };
  });
}

/** A move line creation command: Odoo `Command.create(vals)` is `(0, 0, vals)`. */
export type MoveLineCommand = readonly [0, 0, Readonly<Record<string, unknown>>];

export interface SerialMoveLineCommandsInput {
  readonly commands: readonly MoveLineCommand[];
  readonly productUseExpirationDate: boolean;
  readonly today: OdooDateTime;
  readonly productExpirationTime: number;
}

/**
 * `_generate_serial_move_line_commands` (:36-45): for an expirable product
 * every creation command without an expiration date gets today plus the
 * product expiration time.
 */
export function computeSerialMoveLineCommands(
  input: SerialMoveLineCommandsInput,
): MoveLineCommand[] {
  if (!input.productUseExpirationDate) return [...input.commands];
  const date = addDays(input.today, input.productExpirationTime);
  return input.commands.map((command) => {
    const vals = command[2];
    if ('expiration_date' in vals) return command;
    return [0, 0, { ...vals, expiration_date: date }];
  });
}

/** The parsed extra string: a quantity, an expiration date, or ignored. */
export type StringFieldData = Readonly<Record<string, number | OdooDateTime>> | 'ignore' | false;

export interface StringIntoFieldDataInput {
  /** The super result: a quantity dict or False. */
  readonly baseResult: StringFieldData;
  /** dateutil.parse(string, **options); null when it raised ValueError. */
  readonly parsedDateTime: OdooDateTime | null;
  /** `bool(self)`: whether the move recordset is non-empty. */
  readonly moveExists: boolean;
  readonly moveUseExpirationDate: boolean;
}

/**
 * `_convert_string_into_field_data` (:47-58): a super result wins; otherwise a
 * parsed date is ignored when the move's product does not use expiration
 * dates, and becomes `expiration_date` when it does. An unparsed string keeps
 * the (falsy) super result so the caller falls back to the full lot name.
 */
export function computeStringIntoFieldData(input: StringIntoFieldDataInput): StringFieldData {
  if (input.baseResult) return input.baseResult;
  if (input.parsedDateTime === null) return input.baseResult;
  if (input.moveExists && !input.moveUseExpirationDate) return 'ignore';
  return { expiration_date: input.parsedDateTime };
}

export interface FormattingOptionsInput {
  /** The date strings following the lot name (lot_text_parts[1:]). */
  readonly strings: readonly string[];
  /** The super options, {} in stock.move. */
  readonly options: Readonly<Record<string, boolean>>;
  /** res.lang.date_format of the user's language. */
  readonly userLangDateFormat: string;
}

/**
 * `_get_formating_options` (:60-91): guesses dateutil options from the first
 * two date parts. A lettered first part is assumed to be the month, a value
 * above 31 makes it the year, and a value above 12 followed by a lettered or
 * small value makes it the day. An ambiguous pair falls back to the user
 * language's date format, whose first parameter decides.
 */
export function computeFormattingOptions(input: FormattingOptionsInput): Record<string, boolean> {
  const options: Record<string, boolean> = { ...input.options };
  const dateRegex = /[^-/ ]+/g;
  const letterRegex = /[a-zA-Z]/;
  for (const string of input.strings) {
    const dateData = string.match(dateRegex) ?? [];
    if (dateData.length < 2) continue;
    const value1 = dateData[0] ?? '';
    const value2 = dateData[1] ?? '';
    if (letterRegex.test(value1)) break;
    if (pythonInt(value1) > 31) {
      options.yearfirst = true;
      break;
    } else if (pythonInt(value1) > 12 && (letterRegex.test(value2) || pythonInt(value2) <= 12)) {
      options.dayfirst = true;
      break;
    } else {
      if (/^%[mbB]/.test(input.userLangDateFormat)) return options;
      if (/^%[djaA]/.test(input.userLangDateFormat)) {
        options.dayfirst = true;
        break;
      }
      if (/^%[yY]/.test(input.userLangDateFormat)) {
        options.yearfirst = true;
        break;
      }
    }
  }
  return options;
}

/**
 * `_update_reserved_quantity` (:93-96) and `_get_available_quantity`
 * (:98-100): an expirable product's reservation searches with
 * `with_expiration` set to the move's date; other products keep the plain
 * call. Returns the context date, null meaning no `with_expiration` key.
 */
export function computeExpirationContextDate(input: {
  readonly productUseExpirationDate: boolean;
  readonly moveDate: OdooDateTime | null;
}): OdooDateTime | null {
  return input.productUseExpirationDate ? input.moveDate : null;
}
