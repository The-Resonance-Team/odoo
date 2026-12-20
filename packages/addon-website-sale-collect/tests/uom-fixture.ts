import type { StockUnitOfMeasure } from '@odoo/addon-website-sale-collect';

/** A UoM with a conversion factor and a display name. */
export function uom(id: number, factor: number, name: string): StockUnitOfMeasure {
  return { id: BigInt(id), factor, name };
}

export const UNIT = uom(1, 1, 'Units');
export const PACK_OF_6 = uom(2, 6, 'Pack of 6');
export const DOZEN = uom(3, 12, 'Dozen');
