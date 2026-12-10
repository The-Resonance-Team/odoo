import { describe, expect, test } from 'bun:test';

import {
  applyCopiedResources,
  mapResourceCopyDefaults,
  planMixinCreate,
  prepareResourceValues,
  resolveExistingResourceTz,
  resolveMixinTz,
} from '../index';

// Odoo 20 source: odoo-old/addons/resource/models/resource_mixin.py
//   create :29-51, _prepare_resource_values :53-63, copy_data :65-80.
// Creating, assigning and copying resources is DML and stays in the caller.

describe('prepareResourceValues (_prepare_resource_values, :53-63)', () => {
  test('name, tz, company and calendar are prepared', () => {
    expect(
      prepareResourceValues(
        { recName: 'Jean', tz: 'Europe/Brussels', companyId: 2n, resourceCalendarId: 5n },
        'Europe/Brussels',
        9n,
      ),
    ).toEqual({ name: 'Jean', tz: 'Europe/Brussels', companyId: 2n, calendarId: 5n });
  });

  test('a falsy tz and calendar are omitted', () => {
    // :55-56 and :60-62 only write truthy values.
    expect(
      prepareResourceValues({ recName: 'Jean', tz: '', resourceCalendarId: null }, null, 9n),
    ).toEqual({ name: 'Jean', companyId: 9n });
  });

  test('an absent company key uses the current company', () => {
    // :57: vals.get('company_id', self.env.company.id).
    expect(prepareResourceValues({ recName: 'Jean' }, null, 9n)).toEqual({
      name: 'Jean',
      companyId: 9n,
    });
  });

  test('an explicit falsy company suppresses the default', () => {
    // dict.get only applies its default to a missing key.
    expect(prepareResourceValues({ recName: 'Jean', companyId: null }, null, 9n)).toEqual({
      name: 'Jean',
    });
  });

  test('a missing name stays null', () => {
    expect(prepareResourceValues({}, null, null)).toEqual({ name: null });
  });
});

describe('resolveMixinTz (create, :39)', () => {
  test('the values tz wins', () => {
    expect(resolveMixinTz('UTC', 'Europe/Brussels')).toBe('UTC');
  });

  test('the company tz is the fallback', () => {
    expect(resolveMixinTz(null, 'Europe/Brussels')).toBe('Europe/Brussels');
  });

  test('an empty values tz falls back', () => {
    // :39: vals.get('tz', False) or companies_tz.get(...).
    expect(resolveMixinTz('', 'Europe/Brussels')).toBe('Europe/Brussels');
  });

  test('no tz stays empty', () => {
    expect(resolveMixinTz(undefined, undefined)).toBeNull();
  });
});

describe('resolveExistingResourceTz (create, :42-44)', () => {
  test('the values tz wins', () => {
    expect(resolveExistingResourceTz('UTC', 'Asia/Tokyo')).toBe('UTC');
  });

  test('the resource tz is forwarded', () => {
    // :44: vals['tz'] = self.env['resource.resource'].browse(...).tz.
    expect(resolveExistingResourceTz(null, 'Asia/Tokyo')).toBe('Asia/Tokyo');
  });

  test('no tz stays empty', () => {
    expect(resolveExistingResourceTz(undefined, undefined)).toBeNull();
  });
});

describe('planMixinCreate (create, :29-51)', () => {
  const companiesTz = new Map([[2n, 'Europe/Brussels']]);
  const resourcesTz = new Map([[10n, 'Asia/Tokyo']]);
  const values = [
    { recName: 'A', companyId: 2n },
    { resourceId: 10n, recName: 'B' },
    { recName: 'C', tz: 'UTC', companyId: 2n },
    { resourceId: 11n, tz: 'UTC' },
  ];
  const plan = planMixinCreate(values, companiesTz, resourcesTz, 9n);

  test('one resource is prepared per entry without a resource', () => {
    expect(plan.resourceValues).toEqual([
      { name: 'A', tz: 'Europe/Brussels', companyId: 2n },
      { name: 'C', tz: 'UTC', companyId: 2n },
    ]);
  });

  test('the resource indexes follow the input order', () => {
    expect(plan.resourceIndexes).toEqual([0, 2]);
  });

  test('an existing resource without tz gets its resource tz', () => {
    expect(plan.values[1]).toEqual({ resourceId: 10n, recName: 'B', tz: 'Asia/Tokyo' });
  });

  test('an existing resource with tz is unchanged', () => {
    expect(plan.values[3]).toEqual({ resourceId: 11n, tz: 'UTC' });
  });

  test('the input values are not mutated', () => {
    expect(values[1]).toEqual({ resourceId: 10n, recName: 'B' });
  });

  test('an empty list plans nothing', () => {
    expect(planMixinCreate([], new Map(), new Map(), null)).toEqual({
      resourceValues: [],
      resourceIndexes: [],
      values: [],
    });
  });
});

describe('mapResourceCopyDefaults (copy_data, :69-73)', () => {
  test('company and calendar defaults are forwarded', () => {
    expect(mapResourceCopyDefaults({ companyId: 2n, resourceCalendarId: 5n })).toEqual({
      companyId: 2n,
      calendarId: 5n,
    });
  });

  test('missing keys are not forwarded', () => {
    expect(mapResourceCopyDefaults({})).toEqual({});
  });

  test('a present false value is forwarded', () => {
    // :70-73 test `in default`, not truthiness.
    expect(mapResourceCopyDefaults({ companyId: null, resourceCalendarId: null })).toEqual({
      companyId: null,
      calendarId: null,
    });
  });
});

describe('applyCopiedResources (copy_data, :74-80)', () => {
  test('each copied resource fills its record values', () => {
    expect(
      applyCopiedResources(
        [{ recName: 'A' }, { recName: 'B' }],
        [
          { id: 21n, companyId: 2n, calendarId: 5n },
          { id: 22n, companyId: null, calendarId: 6n },
        ],
      ),
    ).toEqual([
      { recName: 'A', resourceId: 21n, companyId: 2n, resourceCalendarId: 5n },
      { recName: 'B', resourceId: 22n, companyId: null, resourceCalendarId: 6n },
    ]);
  });

  test('unpaired values entries are returned unchanged', () => {
    // :76: Odoo zips the copied resources and the values.
    const result = applyCopiedResources(
      [{ recName: 'A' }, { recName: 'B' }],
      [{ id: 21n, companyId: 2n, calendarId: 5n }],
    );
    expect(result[1]).toEqual({ recName: 'B' });
  });

  test('the input values are not mutated', () => {
    const values = [{ recName: 'A' }];
    applyCopiedResources(values, [{ id: 21n, companyId: 2n, calendarId: 5n }]);
    expect(values).toEqual([{ recName: 'A' }]);
  });
});
