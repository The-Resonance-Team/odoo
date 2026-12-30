import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';
import { lineRow, orderRow, writePrisma } from './web.sale-order.spec-support';

export const flagNames = ['product_updatable', 'product_uom_readonly'];
export const readMethods = ['read', 'search_read', 'web_read', 'web_search_read'] as const;
type ReadMethod = (typeof readMethods)[number];

/** Real dispatch; only persistence is doubled, with current-owner joins on each load. */
export function readFixture(owner = {}, line = {}, other = {}) {
  const fixture = writePrisma({
    saleOrder: [orderRow(owner), orderRow({ id: 20n, name: 'S20', ...other })],
    saleOrderLine: [lineRow(11n, 10n, line), lineRow(21n, 20n, { sequence: 1 })],
  });
  const client = fixture.prisma.client;
  const prisma = prismaWith({
    ...client,
    saleOrderLine: {
      ...client.saleOrderLine,
      findMany: async (args: Parameters<typeof client.saleOrderLine.findMany>[0]) => {
        const current = writePrisma({ saleOrderLine: fixture.state.saleOrderLine });
        const rows = await current.prisma.client.saleOrderLine.findMany(args);
        return rows.map((row) => ({
          ...row,
          order: fixture.state.saleOrder.find((order) => order.id === row.orderId),
        }));
      },
    },
  });
  return { prisma, state: fixture.state };
}

export async function readFlags(
  prisma: ReturnType<typeof readFixture>['prisma'],
  method: ReadMethod = 'read',
  fields = flagNames,
) {
  const web = method.startsWith('web_');
  const search = method.includes('search');
  const result = await callModel(prisma, {
    model: 'sale.order.line',
    method,
    args: [search ? [] : [11, 21], ...(web ? [] : [fields])],
    kwargs: web ? { specification: Object.fromEntries(fields.map((name) => [name, {}])) } : {},
  });
  return (
    method === 'web_search_read' ? (result as { records: unknown }).records : result
  ) as Record<string, unknown>[];
}
