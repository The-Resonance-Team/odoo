import { describe, expect, test } from 'bun:test';

import { parentFixture, paths } from './web.relations.parents.spec-support';

const methods = ['write', 'web_save'] as const;
const selections = [[10], [10, 40], [20], [30], [40]] as const;
const routes = [
  { name: 'unselected external destination', owners: [20], totals: [0, 17, 7, 0] },
  { name: 'A to B to C', owners: [20, 30], totals: [0, 5, 19, 0] },
  { name: 'unchanged inverse', owners: [10], totals: [12, 5, 7, 0] },
  { name: 'no inverse field', owners: [], totals: [12, 5, 7, 0] },
] as const;

for (const path of [paths[0], paths[1]]) {
  describe(`Wave 95 UPDATE affected parents: ${path.model}`, () => {
    for (const method of methods) {
      for (const ids of selections) {
        for (const route of routes) {
          test(`${method} selected ${ids}: ${route.name}`, async () => {
            const fixture = parentFixture(path);
            const commands = route.owners.length
              ? route.owners.map((owner) => [1, 11, { [path.inverse]: [owner, `Parent ${owner}`] }])
              : [[1, 11, { sequence: 8 }]];
            await fixture.save(method, ids, commands);
            expect(fixture.parents().map((row) => row.amountTotal)).toEqual([...route.totals]);
            expect(fixture.parents().map((row) => row.amountUntaxed)).toEqual([...route.totals]);
            expect(fixture.parents().map((row) => row.amountTax)).toEqual([0, 0, 0, 0]);
            const owner = route.owners.at(-1) ?? 10;
            expect(fixture.lines().find((row) => row.id === 11n)?.[path.column]).toBe(
              BigInt(owner),
            );
            if (path.model === 'purchase.order') {
              expect(fixture.parents().map((row) => row.amountTotalCc)).toEqual([...route.totals]);
            }
            expect(fixture.lines().find((row) => row.id === 11n)?.priceTotal).toBe(12);
          });
        }
      }

      test(`${method} separate transfers expose correct intermediate totals`, async () => {
        const fixture = parentFixture(path);
        await fixture.save(method, [10], [[1, 11, { [path.inverse]: 20 }]]);
        expect(fixture.parents().map((row) => row.amountTotal)).toEqual([0, 17, 7, 0]);
        await fixture.save(method, [10], [[1, 11, { [path.inverse]: 30 }]]);
        expect(fixture.parents().map((row) => row.amountTotal)).toEqual([0, 5, 19, 0]);
      });

      test(`${method} destination compute failure rolls back the entire write`, async () => {
        const fixture = parentFixture(path, { failCompute: true });
        const before = structuredClone(fixture.snapshot());
        await expect(fixture.save(method, [10], [[1, 11, { [path.inverse]: 20 }]])).rejects.toThrow(
          'destination compute failed',
        );
        expect(fixture.snapshot()).toEqual(before);
      });

      test(`${method} late current-owner guard rolls back external transfer`, async () => {
        const destination = path.model === 'sale.order' ? { locked: true } : { state: 'purchase' };
        const fixture = parentFixture(path, { destination });
        const before = structuredClone(fixture.snapshot());
        const late = path.model === 'sale.order' ? [1, 11, { price_unit: 99 }] : [2, 11, 0];
        const message = path.model === 'sale.order' ? 'locked order' : 'purchase order';
        await expect(
          fixture.save(method, [10], [[1, 11, { [path.inverse]: 20 }], late]),
        ).rejects.toThrow(message);
        expect(fixture.snapshot()).toEqual(before);
      });
    }
  });
}
