import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { parseAggregates, parseGroupby } from './web.groupby';
import { isRecord } from './web.read.group';
import { readGroupRows } from './web.formatted.group';
import { domainOf } from './web.orm.reads';

import type { ModelDescriptor } from './web.models';

/** Python's str() of a group value: booleans capitalized, pairs reduced to ids. */
function pythonStr(value: unknown): string {
  const adapted = Array.isArray(value) ? value[0] : value;
  if (adapted === true) return 'True';
  if (adapted === false || adapted === null || adapted === undefined) return 'False';
  return String(adapted);
}

/**
 * read_progress_bar(domain, group_by, progress_bar): the per-kanban-column
 * counts of each progress bar state.
 * Odoo 20: addons/web/models/models.py:1632.
 */
export async function readProgressBar(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<Record<string, Record<string, number>>> {
  const domain = domainOf(args, kwargs);
  const groupByValue = args[1] ?? kwargs.group_by;
  if (typeof groupByValue !== 'string' || groupByValue === '') {
    throw new BadRequestException('group_by must be a field name');
  }
  const progress = isRecord(args[2] ?? kwargs.progress_bar)
    ? ((args[2] ?? kwargs.progress_bar) as Record<string, unknown>)
    : {};
  const field = typeof progress.field === 'string' ? progress.field : '';
  const colors = isRecord(progress.colors) ? progress.colors : {};
  const colorValues = Object.keys(colors);
  // Odoo: formatted_read_group(domain, [group_by, progress_bar['field']], ['__count']).
  const groups = await readGroupRows(
    prisma,
    descriptor,
    domain,
    parseGroupby([groupByValue, field], descriptor.fields),
    parseAggregates(['__count'], descriptor.fields),
    [],
    0,
    undefined,
    undefined,
    kwargs.context,
  );
  const result: Record<string, Record<string, number>> = {};
  for (const group of groups) {
    const fieldValue = group[field];
    // Python membership: only the string keys of the colors dict can match.
    if (typeof fieldValue !== 'string' || !Object.hasOwn(colors, fieldValue)) continue;
    const key = pythonStr(group[groupByValue]);
    result[key] ??= Object.fromEntries(colorValues.map((value) => [value, 0]));
    result[key][fieldValue] += Number(group.__count ?? 0);
  }
  return result;
}
