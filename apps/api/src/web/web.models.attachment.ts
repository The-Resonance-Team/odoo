import { PrismaService } from '@odoo/pkg-db';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** Odoo's datetime wire format for a Prisma timestamp. */
function odooDateTime(date: Date | null | undefined): string | false {
  return date === null || date === undefined
    ? false
    : date.toISOString().replace('T', ' ').slice(0, 19);
}

/**
 * ir.attachment (ir_attachment.py), served from the Attachment table. raw is
 * the binary payload the image library reads as {content, mimetype, filename},
 * base64 like Odoo's binary fields; an attachment whose bytes live in the file
 * store (stored_filename) has no raw value yet.
 */
export const attachmentModel: ModelDescriptor = {
  model: 'ir.attachment',
  order: 'id desc',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    description: { type: 'char', string: 'Description' },
    res_model: { type: 'char', string: 'Resource Model' },
    res_field: { type: 'char', string: 'Resource Field' },
    res_id: { type: 'integer', string: 'Resource ID' },
    res_name: { type: 'char', string: 'Resource Name' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    type: {
      type: 'selection',
      string: 'Type',
      selection: [
        ['url', 'URL'],
        ['binary', 'File'],
      ],
    },
    url: { type: 'char', string: 'Url' },
    public: { type: 'boolean', string: 'Is public' },
    access_token: { type: 'char', string: 'Access Token' },
    raw: { type: 'binary', string: 'Raw' },
    file_size: { type: 'integer', string: 'File Size' },
    checksum: { type: 'char', string: 'Checksum/SHA1' },
    mimetype: { type: 'char', string: 'Mime Type' },
    index_content: { type: 'text', string: 'Indexed Content' },
    create_date: { type: 'datetime', string: 'Created on' },
    write_date: { type: 'datetime', string: 'Last Updated on' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.attachment.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        description: true,
        resourceModel: true,
        resourceField: true,
        resourceId: true,
        resourceName: true,
        companyId: true,
        attachmentType: true,
        url: true,
        isPublic: true,
        accessToken: true,
        databaseData: true,
        fileSize: true,
        checksum: true,
        mimetype: true,
        indexedContent: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { id: 'desc' },
    });
    return new Map(
      rows.map((row) => {
        const mimetype = row.mimetype ?? 'application/octet-stream';
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name,
          display_name: row.name,
          description: row.description ?? false,
          res_model: row.resourceModel ?? false,
          res_field: row.resourceField ?? false,
          res_id: row.resourceId === null ? false : Number(row.resourceId),
          res_name: row.resourceName ?? false,
          company_id: row.companyId === null ? false : Number(row.companyId),
          type: row.attachmentType,
          url: row.url ?? false,
          public: row.isPublic ?? false,
          access_token: row.accessToken ?? false,
          raw:
            row.databaseData === null
              ? false
              : {
                  content: Buffer.from(row.databaseData).toString('base64'),
                  mimetype,
                  filename: row.name,
                },
          file_size: row.fileSize ?? 0,
          checksum: row.checksum ?? false,
          mimetype,
          index_content: row.indexedContent ?? false,
          create_date: odooDateTime(row.createdAt),
          write_date: odooDateTime(row.updatedAt),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
