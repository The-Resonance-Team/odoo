import { describe, expect, it } from 'bun:test';
import {
  dateToSpreadsheetDateNumber,
  indexToColumnLetter,
  strftimeFormatToSpreadsheetDateFormat,
  strftimeFormatToSpreadsheetTimeFormat,
  toCellReference,
} from '../index';

describe('spreadsheet utils', () => {
  it('converts column indexes and cell refs', () => {
    expect(indexToColumnLetter(0)).toBe('A');
    expect(indexToColumnLetter(26)).toBe('AA');
    expect(toCellReference(1, 2)).toBe('B3');
  });

  it('converts strftime formats', () => {
    expect(strftimeFormatToSpreadsheetTimeFormat('%H:%M:%S')).toBe('hh:mm:ss');
    expect(strftimeFormatToSpreadsheetTimeFormat('%I:%M %p')).toBe('hh:mm a');
    expect(strftimeFormatToSpreadsheetDateFormat('%m/%d/%Y')).toBe('mm/dd/yyyy');
  });

  it('converts dates to spreadsheet serial numbers', () => {
    expect(dateToSpreadsheetDateNumber({ year: 1899, month: 12, day: 30 })).toBe(0);
    expect(dateToSpreadsheetDateNumber({ year: 1900, month: 1, day: 1 })).toBe(2);
  });
});
