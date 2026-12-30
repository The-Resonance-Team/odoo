import type { PrismaService } from '@odoo/pkg-db';

import { callModel } from './web.orm';
import { sessionUser } from './web.purchase-order.spec-support';

export const lineMethods = ['write', 'web_save'] as const;
export const displayTypes = ['line_section', 'line_subsection', 'line_note'] as const;
export const orderStates = ['draft', 'sent', 'to approve', 'purchase', 'cancel'] as const;
export const removals = [
  ['DELETE(2)', [2, 11, 0]],
  ['UNLINK(3)', [3, 11, 0]],
  ['CLEAR(5)', [5, 0, 0]],
  ['SET(6)', [6, 0, []]],
] as const;

/** Calls the real dispatcher, engine and read projection over the transactional fake. */
export function saveLines(
  prisma: PrismaService,
  commands: readonly unknown[],
  method: (typeof lineMethods)[number] = 'write',
  ids: readonly number[] = [10],
  values: Record<string, unknown> = {},
): Promise<unknown> {
  return callModel(
    prisma,
    {
      model: 'purchase.order',
      method,
      args: [
        ids,
        { ...values, order_line: commands },
        { name: {}, note: {}, amount_total: {}, order_line: {} },
      ],
    },
    sessionUser,
  );
}
