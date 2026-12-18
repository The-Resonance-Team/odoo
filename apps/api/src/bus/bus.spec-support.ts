import type { PrismaService } from '@odoo/pkg-db';

export interface FakeBusRow {
  id: bigint;
  channel: string | null;
  message: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

interface BusMessageArgs {
  where?: {
    channel?: { in?: string[] };
    id?: bigint | { gt?: bigint };
  };
  orderBy?: { id?: 'asc' | 'desc' };
  data?: { channel?: string; message?: string; createdAt?: Date };
  select?: { id?: boolean };
}

/**
 * A PrismaService whose BusMessage delegate is an in-memory autoincrement
 * table: the bus only needs create, findMany, findUnique and aggregate.
 */
export function busPrisma(): PrismaService & { busMessages: FakeBusRow[] } {
  const busMessages: FakeBusRow[] = [];
  let nextId = 1n;
  const idFilter = (where: BusMessageArgs['where']): bigint | { gt?: bigint } | undefined =>
    where?.id;
  const delegate = {
    create: async ({ data }: BusMessageArgs): Promise<FakeBusRow> => {
      const row: FakeBusRow = {
        id: nextId,
        channel: data?.channel ?? null,
        message: data?.message ?? null,
        createdAt: data?.createdAt ?? null,
        updatedAt: null,
      };
      nextId += 1n;
      busMessages.push(row);
      return row;
    },
    findMany: async ({ where, orderBy }: BusMessageArgs): Promise<FakeBusRow[]> => {
      const channels = where?.channel?.in ?? [];
      const id = idFilter(where);
      const gt = typeof id === 'object' ? id.gt : undefined;
      const rows = busMessages.filter(
        (row) =>
          (channels.length === 0 || channels.includes(row.channel ?? '')) &&
          (gt === undefined || row.id > gt),
      );
      if (orderBy?.id === 'asc') rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      return rows;
    },
    findUnique: async ({ where }: BusMessageArgs): Promise<FakeBusRow | null> => {
      const id = idFilter(where);
      if (typeof id !== 'bigint') return null;
      return busMessages.find((row) => row.id === id) ?? null;
    },
    aggregate: async (): Promise<{ _max: { id: bigint | null } }> => ({
      _max: { id: busMessages.at(-1)?.id ?? null },
    }),
  };
  const prisma = { client: { busMessage: delegate } } as unknown as PrismaService;
  return Object.assign(prisma, { busMessages });
}
