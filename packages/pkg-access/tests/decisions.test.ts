import { describe, expect, it } from 'bun:test';

import {
  CAPABILITIES,
  canCreateInvoice,
  canLockDates,
  canManageSettings,
  canPostEntry,
  canReadLedger,
  canRegisterPayment,
  canResetToDraft,
  canReverseEntry,
  type AccessDecision,
  type Capability,
  type Principal,
} from '../index';

const COMPANY = 7n;

function principal(overrides: Partial<Principal> = {}): Principal {
  return {
    userId: 42n,
    companyIds: [COMPANY],
    capabilities: [...CAPABILITIES],
    ...overrides,
  };
}

type Check = (principal: Principal, companyId: bigint | null | undefined) => AccessDecision;

const CHECKS: readonly (readonly [string, Capability, Check])[] = [
  ['canCreateInvoice', 'accounting.createInvoice', canCreateInvoice],
  ['canReadLedger', 'accounting.readLedger', canReadLedger],
  ['canPostEntry', 'accounting.postEntry', canPostEntry],
  ['canRegisterPayment', 'accounting.registerPayment', canRegisterPayment],
  ['canReverseEntry', 'accounting.reverseEntry', canReverseEntry],
  ['canResetToDraft', 'accounting.resetToDraft', canResetToDraft],
  ['canLockDates', 'accounting.lockDates', canLockDates],
  ['canManageSettings', 'accounting.manageSettings', canManageSettings],
];

describe('accounting capability decisions', () => {
  for (const [name, capability, check] of CHECKS) {
    it(`${name} allows the capability inside the company scope`, () => {
      expect(check(principal(), COMPANY)).toEqual({ allowed: true, capability });
    });

    it(`${name} denies a principal without the capability`, () => {
      expect(check(principal({ capabilities: [] }), COMPANY)).toEqual({
        allowed: false,
        capability,
        reason: 'missing_capability',
      });
    });

    it(`${name} denies a target company outside the principal's scope`, () => {
      expect(check(principal(), COMPANY + 1n)).toEqual({
        allowed: false,
        capability,
        reason: 'company_not_allowed',
      });
    });

    it(`${name} denies an empty company scope`, () => {
      expect(check(principal({ companyIds: [] }), COMPANY)).toEqual({
        allowed: false,
        capability,
        reason: 'company_not_allowed',
      });
    });

    it(`${name} denies a missing target company`, () => {
      for (const companyId of [null, undefined]) {
        expect(check(principal(), companyId)).toEqual({
          allowed: false,
          capability,
          reason: 'missing_company',
        });
      }
    });
  }
});

describe('fail-closed principals', () => {
  const malformed: readonly (readonly [string, unknown])[] = [
    ['null', null],
    ['a string', 'principal'],
    ['an array', []],
    ['missing userId', { companyIds: [COMPANY], capabilities: [] }],
    ['a numeric userId', { userId: 42, companyIds: [COMPANY], capabilities: [] }],
    ['a zero userId', { userId: 0n, companyIds: [COMPANY], capabilities: [] }],
    ['a non-array companyIds', { userId: 42n, companyIds: COMPANY, capabilities: [] }],
    ['a numeric company id', { userId: 42n, companyIds: [7], capabilities: [] }],
    ['a zero company id', { userId: 42n, companyIds: [0n], capabilities: [] }],
    ['a non-array capabilities', { userId: 42n, companyIds: [COMPANY], capabilities: 'all' }],
  ];

  for (const [label, value] of malformed) {
    it(`denies ${label} principal as malformed`, () => {
      expect(canPostEntry(value as Principal, COMPANY)).toEqual({
        allowed: false,
        capability: 'accounting.postEntry',
        reason: 'malformed_principal',
      });
    });
  }

  it('denies a principal naming an unknown capability', () => {
    const unknown = principal({
      capabilities: ['accounting.fly'] as unknown as Capability[],
    });
    expect(canPostEntry(unknown, COMPANY)).toEqual({
      allowed: false,
      capability: 'accounting.postEntry',
      reason: 'unknown_capability',
    });
  });

  it('denies a principal mixing a known and a non-capability entry', () => {
    const mixed = principal({
      capabilities: ['accounting.postEntry', 7] as unknown as Capability[],
    });
    expect(canPostEntry(mixed, COMPANY)).toEqual({
      allowed: false,
      capability: 'accounting.postEntry',
      reason: 'unknown_capability',
    });
  });
});
