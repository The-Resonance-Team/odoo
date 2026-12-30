import type { PrismaService } from '@odoo/pkg-db';

import { callModel } from './web.orm';
import { sessionUser } from './web.sale-order.spec-support';

export const lineMethods = ['write', 'web_save'] as const;
export const displayTypes = ['line_section', 'line_subsection', 'line_note'] as const;
export const removals = [
  [2, 11, 0],
  [3, 11, 0],
  [5, 0, 0],
  [6, 0, []],
] as const;

/** Real callModel dispatch and transaction engine; persistence is a unit double. */
export function saveLines(
  prisma: PrismaService,
  commands: readonly unknown[],
  method: (typeof lineMethods)[number] = 'write',
  ids: readonly number[] = [10],
  values: Record<string, unknown> = {},
  context: Record<string, unknown> = {},
): Promise<unknown> {
  return callModel(
    prisma,
    {
      model: 'sale.order',
      method,
      args: [ids, { ...values, order_line: commands }],
      kwargs: { context, specification: { name: {}, note: {}, amount_total: {}, order_line: {} } },
    },
    sessionUser,
  );
}

/** Nested read projections represent real relation links, not invoiced quantities. */
export const analyticLine = (unitAmount: unknown) => ({ accountAnalyticLine: { unitAmount } });
