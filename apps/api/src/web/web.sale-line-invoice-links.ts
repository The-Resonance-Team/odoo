import { BadRequestException } from '@nestjs/common';

const label = 'sale.order.line.invoice_lines';

/** Raw stored membership, already ordered by the accounting-line comodel in SQL. */
export function lineInvoiceIds(
  links: readonly { invoiceLine: { id: bigint } }[] | undefined,
): number[] {
  return [
    ...new Set(
      (links ?? []).map(({ invoiceLine }) => {
        const id = Number(invoiceLine.id);
        if (!Number.isSafeInteger(id) || id <= 0) {
          throw new BadRequestException(label + ': unsafe linked invoice-line id');
        }
        return id;
      }),
    ),
  ];
}

/** Direct x2many membership: false is whole-relation emptiness, not a member. */
export function matchesLineInvoices(left: unknown, operator: unknown, right: unknown): boolean {
  if (typeof operator !== 'string' || !['=', '!=', 'in', 'not in'].includes(operator)) {
    throw new BadRequestException(label + ': unsupported operator');
  }
  const operands = operator === 'in' || operator === 'not in' ? right : [right];
  if (
    !Array.isArray(operands) ||
    operands.some(
      (id) => id !== false && (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0),
    )
  ) {
    throw new BadRequestException(label + ': expected positive numeric IDs or false');
  }
  const ids = Array.isArray(left) ? left : [];
  const matched =
    (operands.includes(false) && ids.length === 0) ||
    operands.some((id) => id !== false && ids.includes(id));
  return operator === '!=' || operator === 'not in' ? !matched : matched;
}
