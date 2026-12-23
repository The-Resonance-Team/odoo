import type { BatchContent, BatchPartSnapshot, BatchSnapshot, BillSnapshot } from '../index';

let nextId = 1;

export function utc(value: string): Date {
  return new Date(value);
}

export function batch(overrides: Partial<BatchSnapshot> = {}): BatchSnapshot {
  nextId += 1;
  return {
    id: nextId,
    companyId: 1,
    kind: 'today',
    state: 'requested',
    dateFrom: utc('2026-11-01T00:00:00Z'),
    dateTo: utc('2026-11-08T00:00:00Z'),
    createDate: utc('2026-11-08T12:00:00Z'),
    content: null,
    ...overrides,
  };
}

export function ready(content: BatchContent = { status: { code: 200 } }): BatchContent {
  return content;
}

export function part(overrides: Partial<BatchPartSnapshot> = {}): BatchPartSnapshot {
  nextId += 1;
  return {
    id: nextId,
    partNumber: 1,
    partName: 'part-001.zip.aes',
    decrypted: false,
    ...overrides,
  };
}

export function bill(overrides: Partial<BillSnapshot> = {}): BillSnapshot {
  nextId += 1;
  return {
    id: nextId,
    ksefNumber: 'ksef-number',
    companyId: 1,
    moveType: 'in_invoice',
    status: null,
    ...overrides,
  };
}
