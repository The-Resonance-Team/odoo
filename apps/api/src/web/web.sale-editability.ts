import { BadRequestException } from '@nestjs/common';

type Stored = Readonly<Record<string, unknown>>;
const states = new Set(['draft', 'sent', 'sale', 'cancel']);

/** Float.convert_to_record (:175-176): SQL null/False is zero, not unknown. */
export function saleQuantity(value: unknown, label: string): number {
  if (value === null || value === false) return 0;
  if (value === undefined || typeof value === 'boolean' || Array.isArray(value)) {
    throw new BadRequestException(`${label}: invalid stored sales quantity`);
  }
  // String reads Prisma Decimal without depending on its private representation.
  const text = String(value);
  const number = text.trim() === '' ? NaN : Number(text);
  if (!Number.isFinite(number)) {
    throw new BadRequestException(`${label}: invalid stored sales quantity`);
  }
  return number;
}

export function saleDownpayment(value: unknown, label: string): boolean {
  if (value !== null && typeof value !== 'boolean') {
    throw new BadRequestException(`${label}: invalid stored sales down payment flag`);
  }
  return value === true;
}

export function saleProductFacts(line: Stored, label: string) {
  return {
    downpayment: saleDownpayment(line.isDownpayment, label),
    invoiced: saleQuantity(line.qtyInvoiced, label),
    delivered: saleQuantity(line.qtyDelivered, label),
  };
}

export function saleOwnerState(owner: Stored | undefined, id: bigint, label: string): string {
  if (typeof owner?.state !== 'string' || !states.has(owner.state)) {
    throw new BadRequestException(
      `${label}: sales line ${id} has a missing or invalid owning order state`,
    );
  }
  return owner.state;
}

export function saleOwnerFacts(owner: Stored | undefined, id: bigint, label: string) {
  const state = saleOwnerState(owner, id, label);
  if (owner?.locked !== null && typeof owner?.locked !== 'boolean') {
    throw new BadRequestException(
      `${label}: sales line ${id} has a missing or invalid owning order lock`,
    );
  }
  return { state, locked: owner?.locked === true };
}

/** Pinned sale_order_line.py:1688-1700. Shared by persisted reads and the write guard. */
export function saleProductUpdatable(
  line: ReturnType<typeof saleProductFacts>,
  owner: ReturnType<typeof saleOwnerFacts>,
): boolean {
  return !(
    line.downpayment ||
    owner.state === 'cancel' ||
    (owner.state === 'sale' && (owner.locked || line.invoiced > 0 || line.delivered > 0))
  );
}
