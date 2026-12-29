import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * mail.template (mail_template.py), served from the MailTemplate table. This is
 * a minimal read surface: the template identity, recipients, content and owner.
 * Computed template-category and access flags, and the QWeb/send side effects,
 * are not exposed.
 */
export const mailTemplateModel: ModelDescriptor = {
  model: 'mail.template',
  order: 'user_id, name, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name' },
    display_name: { type: 'char', string: 'Display Name' },
    model_id: { type: 'many2one', string: 'Applies to', relation: 'ir.model' },
    model: { type: 'char', string: 'Related Document Model' },
    subject: { type: 'char', string: 'Subject' },
    email_from: { type: 'char', string: 'Send From' },
    email_to: { type: 'char', string: 'To (Emails)' },
    partner_to: { type: 'char', string: 'To (Partners)' },
    email_cc: { type: 'char', string: 'Cc' },
    partner_cc: { type: 'char', string: 'Cc (Partners)' },
    reply_to: { type: 'char', string: 'Reply To Address' },
    body_html: { type: 'html', string: 'Body' },
    active: { type: 'boolean', string: 'Active' },
    description: { type: 'text', string: 'Template Description' },
    user_id: { type: 'many2one', string: 'Owner', relation: 'res.users' },
    lang: { type: 'char', string: 'Language' },
    auto_delete: { type: 'boolean', string: 'Auto Delete' },
    use_default_to: { type: 'boolean', string: 'Default Recipients' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.mailTemplate.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        model: true,
        modelId: true,
        modelRel: { select: { id: true, name: true } },
        subject: true,
        emailFrom: true,
        emailTo: true,
        partnerTo: true,
        emailCc: true,
        partnerCc: true,
        replyTo: true,
        bodyHtml: true,
        active: true,
        description: true,
        userId: true,
        user: { select: { id: true, login: true, partner: { select: { name: true } } } },
        lang: true,
        autoDelete: true,
        useDefaultTo: true,
      },
      orderBy: [{ userId: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: name,
          model_id: row.modelRel
            ? [Number(row.modelRel.id), resolveTranslatedText(row.modelRel.name) ?? '']
            : row.modelId === null
              ? false
              : Number(row.modelId),
          model: row.model ?? false,
          subject: resolveTranslatedText(row.subject) ?? false,
          email_from: row.emailFrom ?? false,
          email_to: row.emailTo ?? false,
          partner_to: row.partnerTo ?? false,
          email_cc: row.emailCc ?? false,
          partner_cc: row.partnerCc ?? false,
          reply_to: row.replyTo ?? false,
          body_html: resolveTranslatedText(row.bodyHtml) ?? false,
          active: row.active ?? true,
          description: resolveTranslatedText(row.description) ?? false,
          user_id: row.user
            ? [Number(row.user.id), row.user.partner.name ?? row.user.login]
            : row.userId === null
              ? false
              : Number(row.userId),
          lang: row.lang ?? false,
          auto_delete: row.autoDelete ?? true,
          use_default_to: row.useDefaultTo ?? true,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
