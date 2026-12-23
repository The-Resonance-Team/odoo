import { BadRequestException, HttpException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { loadAction } from './web.bootstrap';
import { callModel } from './web.orm';

import type { BreadcrumbAction, BreadcrumbResult, LoadedAction } from './web.types';

const SERVER_ACTION = 'ir.actions.server';
const CLIENT_ACTION = 'ir.actions.client';

/** Odoo's message when a server action has no path: it cannot be restored. */
const SERVER_ACTION_WITHOUT_PATH = 'A server action must have a path to be restored';
/** Gap: the rewrite has no ir.actions.server runner, so a pathed server action is not run. */
const SERVER_ACTION_NOT_RUN = 'Server actions are not run by the rewrite';
const MISSING_RECORD = 'Record does not exist or has been deleted.';
const NEW_RECORD = 'New';

/** Odoo only restores a breadcrumb when the action has a non-form/search view. */
function hasMultiRecordView(action: LoadedAction): boolean {
  return (action.views ?? []).some((view) => view[1] !== 'form' && view[1] !== 'search');
}

/**
 * The display name of one record, read through the exposed model surface.
 * Odoo raises MissingError/AccessError here; the rewrite answers the same
 * error entry, using the dispatcher's message for a model or field it lacks.
 */
async function recordBreadcrumb(
  prisma: PrismaService,
  model: string,
  recordId: number | string,
): Promise<BreadcrumbResult> {
  try {
    const records = await callModel(prisma, {
      model,
      method: 'read',
      args: [[recordId], ['display_name']],
    });
    const record = Array.isArray(records)
      ? (records[0] as Record<string, unknown> | undefined)
      : undefined;
    if (record === undefined) return { error: MISSING_RECORD };
    const name = record.display_name;
    return { display_name: typeof name === 'string' ? name : '' };
  } catch (error) {
    if (error instanceof HttpException) return { error: error.message };
    throw error;
  }
}

/**
 * One breadcrumb entry (web/controllers/action.py:load_breadcrumbs, one loop
 * turn): {display_name} keeps the entry, {error} removes it, and an entry with
 * neither an action nor a model is Odoo's BadRequest.
 */
async function breadcrumbOf(
  prisma: PrismaService,
  entry: BreadcrumbAction,
  next: BreadcrumbAction | undefined,
  language?: string,
): Promise<BreadcrumbResult> {
  const recordId = entry.resId;
  if (entry.action) {
    let action: LoadedAction;
    try {
      action = await loadAction(prisma, entry.action, language);
    } catch (error) {
      if (error instanceof NotFoundException) return { error: error.message };
      throw error;
    }
    if (action.type === SERVER_ACTION) {
      return { error: action.path ? SERVER_ACTION_NOT_RUN : SERVER_ACTION_WITHOUT_PATH };
    }
    // Client actions don't have multi-record views, so the next controller
    // cannot be restored from the same action.
    if (action.type === CLIENT_ACTION && next && entry.action === next.action) {
      return { error: "Client actions don't have multi-record views" };
    }
    if (recordId) {
      if (recordId === 'new') return { display_name: NEW_RECORD };
      if (action.res_model) return recordBreadcrumb(prisma, action.res_model, recordId);
      return { display_name: action.name };
    }
    if (action.res_model && action.type !== CLIENT_ACTION) {
      // Gap: Odoo also checks the user's read access on the model here.
      return { display_name: hasMultiRecordView(action) ? action.name : null };
    }
    return { display_name: action.name };
  }
  if (entry.model) {
    if (!recordId) throw new BadRequestException('Actions with a model should also have a resId');
    return recordId === 'new'
      ? { display_name: NEW_RECORD }
      : recordBreadcrumb(prisma, entry.model, recordId);
  }
  throw new BadRequestException('Actions should have either an action (id or path) or a model');
}

/**
 * /web/action/load_breadcrumbs (web/controllers/action.py:load_breadcrumbs):
 * one answer per entry, in order. The entries are independent, so they are
 * resolved together; a bad entry still rejects the whole request like Odoo's
 * BadRequest.
 */
export function loadBreadcrumbs(
  prisma: PrismaService,
  actions: readonly BreadcrumbAction[],
  language?: string,
): Promise<BreadcrumbResult[]> {
  return Promise.all(
    actions.map((entry, index) => breadcrumbOf(prisma, entry, actions[index + 1], language)),
  );
}
