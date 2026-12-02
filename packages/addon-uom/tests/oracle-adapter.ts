// Test-only adapter: reads both synthetic oracle fixtures and drives the
// package through its public entry point (../index).
import oracle from './fixtures/oracle-results.json';
import orm from './fixtures/orm-method-results.json';

import {
  checkQty,
  compareProductUnit,
  computePrice,
  computeQuantity,
  deriveFactor,
  floatCompare,
  floatIsZero,
  floatRound,
  isZeroProductUnit,
  roundProductUnit,
} from '../index';
import type { RoundingMethod, UnitOfMeasure } from '../index';

export interface CaseArgs {
  value?: number;
  left?: number;
  right?: number;
  precisionDigits?: number;
  precisionRounding?: number;
  roundingMethod?: RoundingMethod;
  fromId?: number | null;
  toId?: number | null;
  selfId?: number;
  targetId?: number;
  unitId?: number;
  packagingId?: number;
  qty?: number;
  price?: number;
  round?: boolean;
  digits?: number;
  envDigits?: number;
  productQty?: number;
}

export interface OracleCase {
  id: string;
  op: string;
  call: string;
  args: CaseArgs;
  expected: number | boolean;
  note: string;
}

export interface OrmCase {
  id: string;
  op: string;
  args: CaseArgs;
  digits: number;
  expected?: number | boolean;
  error?: string;
  message?: string;
  note: string;
}

export interface ErrorCase {
  id: string;
  op: string;
  call: string;
  args: CaseArgs;
  error: string;
  message: string;
  note: string;
}

export const floatCases = oracle.floatCases as unknown as OracleCase[];
export const uomCases = oracle.uomCases as unknown as OracleCase[];
export const errorCases = oracle.errorCases as unknown as ErrorCase[];
export const ormCases = orm.cases as unknown as OrmCase[];

const unitMeta = Object.values(oracle.meta.units) as unknown as Array<{
  id: number;
  factor: number;
  relativeFactor: number;
  parentId: number | null;
}>;

// Canonical identity is bigint only; synthetic numeric fixture ids convert here.
const units = new Map<bigint, UnitOfMeasure>(
  unitMeta.map((item) => [
    BigInt(item.id),
    {
      id: BigInt(item.id),
      factor: item.factor,
      relativeFactor: item.relativeFactor,
    },
  ]),
);

const parentFactors = new Map<bigint, number>(
  unitMeta
    .filter((item) => item.parentId != null)
    .map((item) => [BigInt(item.id), units.get(BigInt(item.parentId as number))?.factor as number]),
);

function unitOrNull(id: number | null | undefined): UnitOfMeasure | null {
  if (id == null) return null;
  const found = units.get(BigInt(id));
  if (found === undefined) throw new Error(`unknown fixture unit id ${id}`);
  return found;
}

function unit(id: number | null | undefined): UnitOfMeasure {
  const found = unitOrNull(id);
  if (found === null) throw new Error(`fixture unit id ${id} is empty`);
  return found;
}

export function runFloatCase(testCase: OracleCase): number | boolean {
  const args = testCase.args;
  switch (testCase.op) {
    case 'floatRound':
      return floatRound(args.value as number, {
        precisionDigits: args.precisionDigits,
        precisionRounding: args.precisionRounding,
        roundingMethod: args.roundingMethod,
      });
    case 'floatIsZero':
      return floatIsZero(args.value as number, {
        precisionDigits: args.precisionDigits,
        precisionRounding: args.precisionRounding,
      });
    case 'floatCompare':
      return floatCompare(args.left as number, args.right as number, {
        precisionDigits: args.precisionDigits,
      });
    default:
      throw new Error(`unhandled float op ${testCase.op}`);
  }
}

export function runUomCase(testCase: OracleCase): number | boolean {
  const args = testCase.args;
  switch (testCase.op) {
    case 'computeQuantity':
      return computeQuantity(unitOrNull(args.fromId), args.qty as number, unitOrNull(args.toId), {
        round: args.round,
        roundingMethod: args.roundingMethod,
        // Fixture precision is 2 unless an explicit override is present.
        digits: args.digits ?? args.envDigits ?? 2,
      });
    case 'computePrice':
      return computePrice(args.price as number, unitOrNull(args.fromId), unitOrNull(args.toId));
    case 'roundProductUnit':
      return roundProductUnit(
        args.value as number,
        args.digits ?? 2,
        args.roundingMethod ?? 'HALF-UP',
      );
    case 'compareProductUnit':
      return compareProductUnit(args.left as number, args.right as number, args.digits ?? 2);
    case 'isZeroProductUnit':
      return isZeroProductUnit(args.value as number, args.digits ?? 2);
    case 'checkQty':
      return checkQty(
        args.productQty as number,
        unit(args.selfId),
        unit(args.targetId),
        args.digits ?? 2,
      );
    case 'deriveFactor': {
      const current = unit(args.unitId);
      return deriveFactor(current.relativeFactor as number, parentFactors.get(current.id));
    }
    default:
      throw new Error(`unhandled uom op ${testCase.op}`);
  }
}

export function runOrmCase(testCase: OrmCase): number | boolean {
  const args = testCase.args;
  switch (testCase.op) {
    case 'computeQuantity':
      return computeQuantity(unitOrNull(args.fromId), args.qty as number, unitOrNull(args.toId), {
        round: args.round,
        roundingMethod: args.roundingMethod,
        digits: testCase.digits,
      });
    case 'computePrice':
      return computePrice(args.price as number, unitOrNull(args.fromId), unitOrNull(args.toId));
    case 'roundProductUnit':
      return roundProductUnit(args.value as number, testCase.digits);
    case 'compareProductUnit':
      return compareProductUnit(args.left as number, args.right as number, testCase.digits);
    case 'isZeroProductUnit':
      return isZeroProductUnit(args.value as number, testCase.digits);
    case 'checkQty':
      return checkQty(
        args.productQty as number,
        unit(args.selfId),
        unit(args.targetId),
        testCase.digits,
      );
    case 'deriveFactor': {
      const current = unit(args.unitId);
      return deriveFactor(current.relativeFactor as number, parentFactors.get(current.id));
    }
    default:
      throw new Error(`unhandled real-method op ${testCase.op}`);
  }
}

export function runErrorCase(testCase: ErrorCase): string | null {
  try {
    if (testCase.op === 'floatRound') {
      floatRound(testCase.args.value as number, {
        precisionDigits: testCase.args.precisionDigits,
        precisionRounding: testCase.args.precisionRounding,
        roundingMethod: testCase.args.roundingMethod,
      });
    } else if (testCase.op === 'computePrice') {
      computePrice(
        testCase.args.price as number,
        unitOrNull(testCase.args.fromId),
        unitOrNull(testCase.args.toId),
      );
    } else if (testCase.op === 'computeQuantity') {
      computeQuantity(
        unitOrNull(testCase.args.fromId),
        testCase.args.qty as number,
        unitOrNull(testCase.args.toId),
        { digits: 2 },
      );
    } else {
      throw new Error(`unhandled error op ${testCase.op}`);
    }
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
