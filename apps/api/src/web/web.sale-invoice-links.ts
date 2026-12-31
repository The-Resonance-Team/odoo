import { BadRequestException } from '@nestjs/common';

const label = 'sale.order.invoice_ids';
const moveTypes = new Set(['out_invoice', 'out_refund', 'out_receipt']);
type SalesLine = {
  saleOrderLineInvoices?: readonly {
    invoiceLine: { move: { id: bigint; moveType: string | null } };
  }[];
};

/** Full sequence/id-ordered sales lines and AML-ordered links, never a presentation prefix. */
export function invoiceIds(lines: readonly SalesLine[]): number[] {
  const result = new Set<number>();
  for (const line of lines) {
    for (const { invoiceLine } of line.saleOrderLineInvoices ?? []) {
      if (!moveTypes.has(invoiceLine.move.moveType ?? '')) continue;
      const id = Number(invoiceLine.move.id);
      if (!Number.isSafeInteger(id) || id <= 0) {
        throw new BadRequestException(label + ': unsafe linked move id');
      }
      result.add(id);
    }
  }
  return [...result];
}

/** A deliberately bounded search surface; false means the whole relation is empty. */
export function matchesInvoiceIds(left: unknown, operator: unknown, right: unknown): boolean {
  if (typeof operator !== 'string' || !['=', '!=', 'in', 'not in'].includes(operator)) {
    throw new BadRequestException(label + ': unsupported operator');
  }
  const membership = operator === 'in' || operator === 'not in';
  const operands = membership ? right : [right];
  if (
    !Array.isArray(operands) ||
    operands.some(
      (id) => id !== false && (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0),
    )
  ) {
    throw new BadRequestException(label + ': expected positive numeric IDs or false');
  }
  if (operands.includes(false) && operands.some((id) => id !== false)) {
    throw new BadRequestException(label + ': mixed false and IDs are not served');
  }
  const ids = Array.isArray(left) ? left : [];
  const matched = operands.includes(false)
    ? ids.length === 0
    : operands.some((id) => ids.includes(id));
  return operator === '!=' || operator === 'not in' ? !matched : matched;
}

/** Validate options even for empty parents; accounting contents are never expanded. */
export function projectInvoiceIds(
  config: Readonly<Record<string, unknown>>,
  relationLabel = 'sale.order.invoice_ids',
): (value: unknown) => unknown {
  if (Object.hasOwn(config, 'context')) {
    throw new BadRequestException(relationLabel + ': context is not served');
  }
  if (
    Object.hasOwn(config, 'limit') &&
    (typeof config.limit !== 'number' || !Number.isSafeInteger(config.limit) || config.limit < 0)
  ) {
    throw new BadRequestException(relationLabel + ': limit must be a nonnegative safe integer');
  }
  let descending: boolean | undefined;
  if (Object.hasOwn(config, 'order')) {
    if (
      typeof config.order !== 'string' ||
      !/^id(?:\s+(?:asc|desc))?$/i.test(config.order.trim())
    ) {
      throw new BadRequestException(
        relationLabel + ': order requires id with optional ASC or DESC',
      );
    }
    descending = /\sdesc$/i.test(config.order.trim());
  }
  const nested = Object.hasOwn(config, 'fields');
  if (nested) {
    const fields = config.fields;
    if (
      !fields ||
      typeof fields !== 'object' ||
      Array.isArray(fields) ||
      Object.entries(fields).some(
        ([name, value]) =>
          name !== 'id' ||
          !value ||
          typeof value !== 'object' ||
          Array.isArray(value) ||
          Object.keys(value).length > 0,
      )
    ) {
      throw new BadRequestException(relationLabel + ': only nested id fields are served');
    }
  }
  return (value) => {
    const ids = Array.isArray(value) ? ([...value] as number[]) : [];
    if (descending !== undefined) ids.sort((a, b) => (descending ? b - a : a - b));
    // An id-only prefix and its remaining stubs have the same shape, for every limit.
    return nested ? ids.map((id) => ({ id })) : ids;
  };
}
