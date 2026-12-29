import { PrismaService } from '@odoo/pkg-db';

import { splitXmlid, toId } from './web.mappers';

const GROUP_MODEL = 'res.groups';

/**
 * Explicit res.groups memberships closed over res.groups.implied_ids.
 * The inheritance table is small, so it is read once and closed in memory.
 */
export async function groupIdsOf(prisma: PrismaService, userId: bigint): Promise<Set<bigint>> {
  const direct = await prisma.client.userRole.findMany({
    where: { userId },
    select: { roleId: true },
  });
  const groups = new Set(direct.map((row) => row.roleId));
  const edges = await prisma.client.roleInheritance.findMany({
    select: { roleId: true, impliedRoleId: true },
  });
  const impliedByRole = new Map<bigint, bigint[]>();
  for (const edge of edges) {
    const implied = impliedByRole.get(edge.roleId) ?? [];
    implied.push(edge.impliedRoleId);
    impliedByRole.set(edge.roleId, implied);
  }
  const frontier = [...groups];
  while (frontier.length > 0) {
    const roleId = frontier.pop() as bigint;
    for (const implied of impliedByRole.get(roleId) ?? []) {
      if (groups.has(implied)) continue;
      groups.add(implied);
      frontier.push(implied);
    }
  }
  return groups;
}

/**
 * Resolve a single Odoo group xmlid for the user. Building block for has_group
 * and has_groups.
 */
async function hasGroupXmlid(
  prisma: PrismaService,
  userId: unknown,
  groupExternalId: unknown,
): Promise<boolean> {
  if (typeof groupExternalId !== 'string') return false;
  const xmlid = splitXmlid(groupExternalId);
  const id = toId(userId);
  if (xmlid === null || id === null) return false;
  const user = await prisma.client.user.findUnique({ where: { id }, select: { id: true } });
  if (user === null) return false;
  const external = await prisma.client.externalIdentifier.findUnique({
    where: { module_name: xmlid },
    select: { modelName: true, recordId: true },
  });
  if (external === null || external.modelName !== GROUP_MODEL || external.recordId === null) {
    return false;
  }
  const groups = await groupIdsOf(prisma, id);
  return groups.has(external.recordId);
}

export async function hasGroup(
  prisma: PrismaService,
  userId: unknown,
  groupExternalId: unknown,
): Promise<boolean> {
  return await hasGroupXmlid(prisma, userId, groupExternalId);
}

/**
 * Odoo's res.users.has_groups: a comma-separated string of fully-qualified
 * group xmlids, each optionally prefixed with '!' to negate. A list of xmlids
 * is also accepted. The session user wins over any caller-supplied id.
 */
export async function hasGroups(
  prisma: PrismaService,
  userId: unknown,
  groupExternalIds: unknown,
): Promise<boolean> {
  const specs: string[] = Array.isArray(groupExternalIds)
    ? groupExternalIds.filter((value): value is string => typeof value === 'string')
    : typeof groupExternalIds === 'string'
      ? [groupExternalIds]
      : [];
  if (specs.length === 0) return false;

  const positives: string[] = [];
  const negatives: string[] = [];
  for (const spec of specs) {
    for (const part of spec.split(',')) {
      const token = part.trim();
      if (token === '' || token === '.') continue;
      if (token.startsWith('!')) {
        const neg = token.slice(1).trim();
        if (neg) negatives.push(neg);
      } else {
        positives.push(token);
      }
    }
  }

  // Negatives first, matching Odoo: any negative membership rejects.
  const negativeMatches = await Promise.all(
    negatives.map((extId) => hasGroupXmlid(prisma, userId, extId)),
  );
  if (negativeMatches.some(Boolean)) return false;

  const positiveMatches = await Promise.all(
    positives.map((extId) => hasGroupXmlid(prisma, userId, extId)),
  );
  // Only negatives given: true when no negative matched.
  return positives.length === 0 || positiveMatches.some(Boolean);
}
