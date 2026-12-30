import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { formatDate } from './web.records';
import { crmLeadWrites } from './web.writes.crm-lead';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

function toNumber(value: unknown): number | false {
  if (value === null || value === undefined) return false;
  return Number(value);
}

function odooDateTime(date: Date | null | undefined): string | false {
  return date === null || date === undefined
    ? false
    : date.toISOString().replace('T', ' ').slice(0, 19);
}

function odooDate(date: Date | null | undefined): string | false {
  return date === null || date === undefined ? false : formatDate(date);
}

/**
 * crm.lead (crm/models/crm_lead.py), served from the CrmLead table.
 * Read surface: identity, pipeline, people, contact, address, UTM and revenue;
 * the writable fields are mapped in web.writes.crm-lead.ts.
 */
export const crmLeadModel: ModelDescriptor = {
  model: 'crm.lead',
  order: 'priority desc, id desc',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Opportunity', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    active: { type: 'boolean', string: 'Active' },
    type: {
      type: 'selection',
      string: 'Type',
      selection: [
        ['lead', 'Lead'],
        ['opportunity', 'Opportunity'],
      ],
    },
    priority: {
      type: 'selection',
      string: 'Priority',
      selection: [
        ['0', 'Low'],
        ['1', 'Medium'],
        ['2', 'High'],
        ['3', 'Very High'],
      ],
    },
    stage_id: { type: 'many2one', string: 'Stage', relation: 'crm.stage' },
    user_id: { type: 'many2one', string: 'Salesperson', relation: 'res.users' },
    team_id: { type: 'many2one', string: 'Sales Team', relation: 'crm.team' },
    partner_id: { type: 'many2one', string: 'Contact', relation: 'res.partner' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    contact_name: { type: 'char', string: 'Contact Name' },
    partner_name: { type: 'char', string: 'Company Name' },
    email_from: { type: 'char', string: 'Email' },
    phone: { type: 'char', string: 'Phone' },
    city: { type: 'char', string: 'City' },
    state_id: { type: 'many2one', string: 'State', relation: 'res.country.state' },
    country_id: { type: 'many2one', string: 'Country', relation: 'res.country' },
    expected_revenue: { type: 'monetary', string: 'Expected Revenue' },
    probability: { type: 'float', string: 'Probability' },
    date_deadline: { type: 'date', string: 'Expected Closing' },
    date_open: { type: 'datetime', string: 'Assignment Date' },
    date_closed: { type: 'datetime', string: 'Closed Date' },
    create_date: { type: 'datetime', string: 'Created on', readonly: true },
    write_date: { type: 'datetime', string: 'Last Updated on', readonly: true },
    description: { type: 'html', string: 'Notes' },
    lost_reason_id: { type: 'many2one', string: 'Lost Reason', relation: 'crm.lost.reason' },
    color: { type: 'integer', string: 'Color Index' },
    tag_ids: { type: 'many2many', string: 'Tags', relation: 'crm.tag' },
    campaign_id: { type: 'many2one', string: 'Campaign', relation: 'utm.campaign' },
    medium_id: { type: 'many2one', string: 'Medium', relation: 'utm.medium' },
    source_id: { type: 'many2one', string: 'Source', relation: 'utm.source' },
    won_status: {
      type: 'selection',
      string: 'Won/Lost',
      selection: [
        ['won', 'Won'],
        ['lost', 'Lost'],
        ['pending', 'Pending'],
      ],
    },
  },
  writes: crmLeadWrites,
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.crmLead.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        active: true,
        type: true,
        priority: true,
        stage: { select: { id: true, name: true } },
        user: { select: { id: true, login: true, partner: { select: { name: true } } } },
        team: { select: { id: true, name: true } },
        partner: { select: { id: true, name: true } },
        company: { select: { id: true, name: true } },
        contactName: true,
        partnerName: true,
        emailFrom: true,
        phone: true,
        city: true,
        state: { select: { id: true, name: true } },
        country: { select: { id: true, name: true } },
        expectedRevenue: true,
        probability: true,
        dateDeadline: true,
        dateOpen: true,
        dateClosed: true,
        createdAt: true,
        updatedAt: true,
        description: true,
        lostReason: { select: { id: true, name: true } },
        color: true,
        crmLeadTags: { select: { tagId: true } },
        campaign: { select: { id: true, name: true } },
        medium: { select: { id: true, name: true } },
        source: { select: { id: true, name: true } },
        wonStatus: true,
      },
      orderBy: [{ priority: 'desc' }, { id: 'desc' }],
    });
    return new Map(
      rows.map((row) => {
        const userName = row.user?.partner.name ?? row.user?.login ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name,
          display_name: row.name,
          active: row.active ?? true,
          type: row.type,
          priority: row.priority ?? '0',
          stage_id: row.stage
            ? [Number(row.stage.id), resolveTranslatedText(row.stage.name) ?? '']
            : false,
          user_id: row.user ? [Number(row.user.id), userName] : false,
          team_id: row.team
            ? [Number(row.team.id), resolveTranslatedText(row.team.name) ?? '']
            : false,
          partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          contact_name: row.contactName ?? false,
          partner_name: row.partnerName ?? false,
          email_from: row.emailFrom ?? false,
          phone: row.phone ?? false,
          city: row.city ?? false,
          state_id: row.state ? [Number(row.state.id), row.state.name] : false,
          country_id: row.country
            ? [Number(row.country.id), resolveTranslatedText(row.country.name) ?? '']
            : false,
          expected_revenue: toNumber(row.expectedRevenue),
          probability: row.probability ?? 0,
          date_deadline: odooDate(row.dateDeadline),
          date_open: odooDateTime(row.dateOpen),
          date_closed: odooDateTime(row.dateClosed),
          create_date: odooDateTime(row.createdAt),
          write_date: odooDateTime(row.updatedAt),
          description: row.description ?? false,
          lost_reason_id: row.lostReason
            ? [Number(row.lostReason.id), resolveTranslatedText(row.lostReason.name) ?? '']
            : false,
          color: row.color ?? 0,
          tag_ids: row.crmLeadTags.map((r: { tagId: bigint }) => Number(r.tagId)),
          campaign_id: row.campaign ? [Number(row.campaign.id), row.campaign.name] : false,
          medium_id: row.medium ? [Number(row.medium.id), row.medium.name] : false,
          source_id: row.source ? [Number(row.source.id), row.source.name] : false,
          won_status: row.wonStatus ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
