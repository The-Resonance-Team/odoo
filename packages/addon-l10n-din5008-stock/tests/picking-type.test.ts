import { describe, expect, test } from 'bun:test';

import { isToExternalLocation, pickingTypeReportName } from '../index';

describe('picking type report names', () => {
  test('the three stock operation codes map to their report names', () => {
    expect(pickingTypeReportName('outgoing')).toBe('Delivery Note');
    expect(pickingTypeReportName('incoming')).toBe('Goods Receipt Note');
    expect(pickingTypeReportName('internal')).toBe('Internal Move');
  });

  test('an unlisted code renders nothing, like dict.get', () => {
    expect(pickingTypeReportName('mrp_operation')).toBeNull();
    expect(pickingTypeReportName('')).toBeNull();
    expect(pickingTypeReportName(null)).toBeNull();
    expect(pickingTypeReportName(undefined)).toBeNull();
  });

  test('a code colliding with an Object prototype key is not a report name', () => {
    expect(pickingTypeReportName('constructor')).toBeNull();
    expect(pickingTypeReportName('toString')).toBeNull();
  });

  test('only an outgoing operation is an external location', () => {
    expect(isToExternalLocation('outgoing')).toBe(true);
    expect(isToExternalLocation('incoming')).toBe(false);
    expect(isToExternalLocation('internal')).toBe(false);
    expect(isToExternalLocation('mrp_operation')).toBe(false);
    expect(isToExternalLocation(null)).toBe(false);
  });
});
