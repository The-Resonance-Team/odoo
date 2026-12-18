import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { fieldsGet } from './web.fields';
import { toId } from './web.mappers';

import type { ModelDescriptor } from './web.models';

/** The attributes Odoo's view processing asks fields_get for. */
const VIEW_FIELD_ATTRIBUTES = [
  'string',
  'help',
  'type',
  'required',
  'readonly',
  'relation',
  'selection',
  'sortable',
  'searchable',
] as const;

/** One [view_id, view_type] pair of the client's get_views call. */
type ViewRequest = readonly [bigint | null, string];

function viewRequests(value: unknown): ViewRequest[] {
  if (!Array.isArray(value)) throw new BadRequestException('views must be a list');
  return value.map((entry) => {
    if (!Array.isArray(entry) || entry.length < 2) {
      throw new BadRequestException('each view must be a [view_id, view_type] pair');
    }
    const type = entry[1];
    if (typeof type !== 'string') throw new BadRequestException('view type must be a string');
    return [toId(entry[0]), type] as const;
  });
}

/** The minimal default view Odoo generates when no ir.ui.view row matches. */
function defaultArch(descriptor: ModelDescriptor, type: string): string {
  const fields = Object.keys(descriptor.fields)
    .filter((name) => name !== 'id' && name !== 'display_name')
    .map((name) => `<field name="${name}"/>`)
    .join('');
  if (type === 'form') return `<form><sheet><group>${fields}</group></sheet></form>`;
  if (type === 'search') return '<search><field name="name"/></search>';
  return `<${type}>${fields}</${type}>`;
}

/**
 * get_views(views, options) of Odoo's Base model (ir_ui_view.py): the stored
 * architecture of each requested view type (the default view of the model
 * when no id is given) and the fields metadata the client renders with.
 *
 * Known gap vs Odoo: inherited views are not merged into the architecture
 * yet; the stored arch of the resolved view is served as it is.
 */
export async function getViews(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const requests = viewRequests(args[0] ?? kwargs.views);
  const options =
    (args[1] ?? kwargs.options) !== null && typeof (args[1] ?? kwargs.options) === 'object'
      ? ((args[1] ?? kwargs.options) as Record<string, unknown>)
      : {};
  const loaded = await Promise.all(
    requests.map(async ([viewId, type]) => {
      const row = await prisma.client.view.findFirst({
        where:
          viewId === null
            ? { modelName: descriptor.model, type, mode: 'primary', active: { not: false } }
            : { id: viewId, active: { not: false } },
        select: { id: true, archDb: true },
        orderBy: viewId === null ? [{ priority: 'asc' }, { id: 'asc' }] : undefined,
      });
      const arch =
        row === null ? defaultArch(descriptor, type) : (resolveTranslatedText(row.archDb) ?? '');
      return [
        type,
        {
          arch,
          id: row === null ? false : Number(row.id),
          ...(options.toolbar ? { toolbar: {} } : {}),
        },
      ] as const;
    }),
  );
  const views: Record<string, unknown> = Object.fromEntries(loaded);
  return {
    views,
    models: {
      [descriptor.model]: {
        fields: fieldsGet(descriptor.fields, undefined, [...VIEW_FIELD_ATTRIBUTES]),
      },
    },
  };
}
