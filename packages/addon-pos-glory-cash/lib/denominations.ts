// Odoo 20 source: addons/pos_glory_cash/static/src/glory_service.js
// _parseGloryCashElement / _getTotalFromGloryCashElement.

import { GLORY_CURRENCY_STATUS } from './constants';

export type GloryDenominationStatus =
  | 'EMPTY'
  | 'NEAR_EMPTY'
  | 'EXIST'
  | 'NEAR_FULL'
  | 'FULL'
  | 'MISSING'
  | 'NA'
  | string;

export type GloryDenomination = {
  value: number;
  amount: number;
  status: GloryDenominationStatus | undefined;
};

type CashNode = {
  getElementsByTagName(name: string): Array<{
    getAttribute(name: string): string | null;
    getElementsByTagName(name: string): Array<{ textContent: string }>;
  }>;
};

/** Parse a Glory <Cash> element into denomination rows. */
export function parseGloryCashElement(cashElement: CashNode): GloryDenomination[] {
  const denominationElements = Array.from(cashElement.getElementsByTagName('Denomination'));
  return denominationElements.map((denomination) => ({
    value: parseInt(denomination.getAttribute('fv') ?? '', 10),
    amount: parseInt(denomination.getElementsByTagName('Piece')[0].textContent, 10),
    status: GLORY_CURRENCY_STATUS[denomination.getElementsByTagName('Status')[0].textContent],
  }));
}

/** Sum the total value of a Glory <Cash> element (amount * face value). */
export function totalFromGloryCashElement(cashElement: CashNode): number {
  const denominations = parseGloryCashElement(cashElement);
  return denominations.reduce((total, next) => total + next.amount * next.value, 0);
}
