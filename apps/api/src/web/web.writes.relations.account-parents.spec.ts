import { describe, expect, test } from 'bun:test';

import { parentFixture, paths } from './web.relations.parents.spec-support';

const methods = ['write', 'web_save'] as const;
const path = paths[2];

describe('Wave 95 accounting affected-parent compatibility', () => {
  for (const method of methods) {
    test(`${method} move_id stays readonly rather than expanding UPDATE ownership`, async () => {
      const fixture = parentFixture(path);
      const before = structuredClone(fixture.snapshot());
      await expect(fixture.save(method, [10], [[1, 11, { move_id: 20 }]])).rejects.toThrow(
        'move_id is not writable',
      );
      expect(fixture.snapshot()).toEqual(before);
    });

    test(`${method} UPDATE of an unselected owner's line refreshes that owner`, async () => {
      const fixture = parentFixture(path);
      await fixture.save(method, [40], [[1, 11, { debit: 18, amount_currency: 18 }]]);
      expect(fixture.parents().map((row) => row.amountTotal)).toEqual([18, 5, 7, 0]);
      expect(fixture.lines()[0]).toMatchObject({ moveId: 10n, debit: 18, balance: 18 });
    });

    test(`${method} LINK then UPDATE preserves amount intent and stored related overrides`, async () => {
      const fixture = parentFixture(path);
      await fixture.save(
        method,
        [20],
        [
          [4, 11, 0],
          [1, 11, { debit: 18, amount_currency: 18, ref: 'Explicit ref' }],
        ],
      );
      expect(fixture.parents().map((row) => row.amountTotal)).toEqual([0, 23, 7, 0]);
      expect(fixture.lines()[0]).toMatchObject({
        moveId: 20n,
        debit: 18,
        balance: 18,
        ref: 'Explicit ref',
        parentState: 'draft',
      });
    });

    test(`${method} multi-parent LINK then UPDATE keeps immediate parent order`, async () => {
      const fixture = parentFixture(path);
      await fixture.save(
        method,
        [20, 30],
        [
          [4, 11, 0],
          [1, 11, { debit: 18, amount_currency: 18 }],
        ],
      );
      expect(fixture.parents().map((row) => row.amountTotal)).toEqual([0, 5, 25, 0]);
      expect(fixture.lines()[0]).toMatchObject({ moveId: 30n, ref: 'Parent 30', balance: 18 });
    });

    test(`${method} posted old owner still rejects after an earlier transfer`, async () => {
      const fixture = parentFixture(path, { destination: { state: 'posted' } });
      const before = structuredClone(fixture.snapshot());
      await expect(
        fixture.save(
          method,
          [30],
          [
            [4, 11, 0],
            [1, 21, { debit: 99 }],
          ],
        ),
      ).rejects.toThrow('posted_move_immutable');
      expect(fixture.snapshot()).toEqual(before);
    });

    test(`${method} late injected FK failure rolls back an earlier transfer`, async () => {
      const fixture = parentFixture(path, { failForeignKey: true });
      const before = structuredClone(fixture.snapshot());
      await expect(
        fixture.save(
          method,
          [20],
          [
            [4, 11, 0],
            [1, 31, { account_id: 999 }],
          ],
        ),
      ).rejects.toThrow('P2003 injected foreign key failure');
      expect(fixture.snapshot()).toEqual(before);
    });
  }
});
