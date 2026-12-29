import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const templateRow = (overrides: Record<string, unknown> = {}) => ({
  id: 7n,
  name: { en_US: 'Invoice: Sending' },
  model: 'account.move',
  modelId: 42n,
  modelRel: { id: 42n, name: { en_US: 'Journal Entry' } },
  subject: { en_US: 'Your invoice {{ object.name }}' },
  emailFrom: '{{ user.email_formatted }}',
  emailTo: null,
  partnerTo: '{{ object.partner_id.id }}',
  emailCc: null,
  partnerCc: null,
  replyTo: null,
  bodyHtml: { en_US: '<p>Hello</p>' },
  active: true,
  description: { en_US: 'Sent to customers with their invoices' },
  userId: 2n,
  user: { id: 2n, login: 'admin', partner: { name: 'Mitchell Admin' } },
  lang: '{{ object.partner_id.lang }}',
  autoDelete: true,
  useDefaultTo: true,
  ...overrides,
});

// Odoo 20: mail.template reads (mail_template.py), minimal web surface.
describe('mail.template adapter', () => {
  test('read projects the template fields and resolves relations', async () => {
    const prisma = prismaWith({
      mailTemplate: { findMany: async () => [templateRow()] },
    });
    expect(
      await callModel(prisma, {
        model: 'mail.template',
        method: 'read',
        args: [
          [7],
          [
            'name',
            'display_name',
            'model_id',
            'model',
            'subject',
            'email_from',
            'partner_to',
            'body_html',
            'active',
            'description',
            'user_id',
            'lang',
            'auto_delete',
            'use_default_to',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 7,
        name: 'Invoice: Sending',
        display_name: 'Invoice: Sending',
        model_id: [42, 'Journal Entry'],
        model: 'account.move',
        subject: 'Your invoice {{ object.name }}',
        email_from: '{{ user.email_formatted }}',
        partner_to: '{{ object.partner_id.id }}',
        body_html: '<p>Hello</p>',
        active: true,
        description: 'Sent to customers with their invoices',
        user_id: [2, 'Mitchell Admin'],
        lang: '{{ object.partner_id.lang }}',
        auto_delete: true,
        use_default_to: true,
      },
    ]);
  });

  test('missing relations and empty translated values become false', async () => {
    const prisma = prismaWith({
      mailTemplate: {
        findMany: async () => [
          templateRow({
            name: null,
            model: null,
            modelId: null,
            modelRel: null,
            subject: null,
            emailFrom: null,
            partnerTo: null,
            bodyHtml: null,
            description: null,
            userId: null,
            user: null,
            lang: null,
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'mail.template',
      method: 'read',
      args: [
        [7],
        ['name', 'display_name', 'model_id', 'model', 'subject', 'user_id', 'lang', 'description'],
      ],
    })) as Record<string, unknown>[];
    expect(records[0]).toEqual({
      id: 7,
      name: '',
      display_name: '',
      model_id: false,
      model: false,
      subject: false,
      user_id: false,
      lang: false,
      description: false,
    });
  });

  test('search_read filters by model and returns ids by default shape', async () => {
    const prisma = prismaWith({
      mailTemplate: {
        findMany: async () => [
          templateRow({ id: 7n, model: 'account.move' }),
          templateRow({
            id: 8n,
            model: 'sale.order',
            modelId: 99n,
            modelRel: { id: 99n, name: { en_US: 'Sales Order' } },
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'mail.template',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['model', '=', 'sale.order']], fields: ['id', 'model'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 8, model: 'sale.order' }]);
  });
});
