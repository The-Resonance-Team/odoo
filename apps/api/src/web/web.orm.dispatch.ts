import { BadRequestException } from '@nestjs/common';
import { runSaleAction } from './web.writes.sale-actions';
import { writeContext } from './web.writes.context';
import type { PrismaService } from '@odoo/pkg-db';

import { dispatchOnchange } from './web.onchange';
import { toIdList } from './web.mappers';
import { copy, create, nameCreate, unlink, webSave, write } from './web.writes';

import type { ModelDescriptor } from './web.models';

/** Odoo's orm_plugin UPDATE_METHODS plus the other model methods that write. */
export const WRITE_METHODS = new Set([
  'create',
  'write',
  'unlink',
  'web_unlink',
  'web_save',
  'web_save_offline',
  'web_save_multi',
  'action_archive',
  'action_unarchive',
  'copy',
  'name_create',
  'toggle_active',
  'web_resequence',
  'action_lock',
  'action_unlock',
  'action_close_invoicing',
  'action_reopen_order',
]);

/** The write methods served on a model whose descriptor has a write surface. */
const SERVED_WRITE_METHODS = new Set([
  'create',
  'write',
  'unlink',
  'web_unlink',
  'web_save',
  'name_create',
  'copy',
  'action_archive',
  'action_unarchive',
  'toggle_active',
]);

/**
 * Serves onchange (safe echo) and the generic write methods, or throws 400
 * when the model or method is not supported. Odoo 20: models.py, web/models.py.
 */
export async function dispatchWrite(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  model: string,
  method: string,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
  sessionUserId?: bigint,
): Promise<unknown> {
  if (method === 'onchange') {
    return await dispatchOnchange(prisma, descriptor, args, kwargs);
  }
  if (descriptor.writes === undefined) {
    throw new BadRequestException(
      `${model}.${method} writes data; ${model} is read-only in the rewrite model API`,
    );
  }
  if (
    model === 'sale.order' &&
    (method === 'action_lock' ||
      method === 'action_unlock' ||
      method === 'action_close_invoicing' ||
      method === 'action_reopen_order')
  ) {
    return runSaleAction(prisma, sessionUserId, args, method);
  }
  if (!SERVED_WRITE_METHODS.has(method)) {
    throw new BadRequestException(
      `${model}.${method} is not served by the rewrite model API; write methods: ${[...SERVED_WRITE_METHODS].join(', ')}`,
    );
  }
  switch (method) {
    case 'create':
      return await create(prisma, descriptor, args[0], sessionUserId, writeContext(kwargs.context));
    case 'write':
      return await write(
        prisma,
        descriptor,
        args[0],
        args[1],
        sessionUserId,
        writeContext(kwargs.context),
      );
    case 'unlink':
    case 'web_unlink':
      return await unlink(prisma, descriptor, args[0], sessionUserId);
    case 'name_create':
      return await nameCreate(prisma, descriptor, args[0], sessionUserId);
    case 'copy':
      return await copy(prisma, descriptor, args[0], args[1], sessionUserId);
    case 'web_save':
      return await webSave(
        prisma,
        descriptor,
        args[0],
        args[1],
        kwargs.specification ?? args[2],
        sessionUserId,
        kwargs.next_id ?? args[3],
        writeContext(kwargs.context),
      );
    case 'action_archive':
      return await write(
        prisma,
        descriptor,
        args[0] ?? (Array.isArray(kwargs.ids) ? kwargs.ids : []),
        { active: false },
        sessionUserId,
      );
    case 'action_unarchive':
      return await write(
        prisma,
        descriptor,
        args[0] ?? (Array.isArray(kwargs.ids) ? kwargs.ids : []),
        { active: true },
        sessionUserId,
      );
    case 'toggle_active': {
      const ids = toIdList(args[0] ?? (Array.isArray(kwargs.ids) ? kwargs.ids : []));
      if (ids.length === 0) return true;
      const records = await descriptor.load(prisma, ids);
      const activeIds = ids.filter((id) => records.get(id)?.active === true);
      const inactiveIds = ids.filter((id) => records.get(id)?.active !== true);
      if (inactiveIds.length > 0)
        await write(prisma, descriptor, inactiveIds, { active: true }, sessionUserId);
      if (activeIds.length > 0)
        await write(prisma, descriptor, activeIds, { active: false }, sessionUserId);
      return true;
    }
    default:
      throw new BadRequestException(`${model}.${method} is not served by the rewrite model API`);
  }
}
