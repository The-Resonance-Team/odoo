import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { hasGroup } from './web.groups';
import {
  crmLeadAfterCreate,
  crmLeadAfterWrite,
  crmLeadBeforeWrite,
} from './web.writes.crm-lead.states';
import { delegateOf, findStageForTeam, idOf, loadStages } from './web.writes.crm-lead.stages';

import type { FieldMap } from './web.fields';
import type { ModelWrites, WriteClient } from './web.writes';
import type { RelationTargetWrites } from './web.writes.relations';

/** crm.lead field metadata (addons/crm/models/crm_lead.py) for the writable surface. */
export const leadFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  name: { type: 'char', string: 'Opportunity', required: true },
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
  description: { type: 'html', string: 'Notes' },
  lost_reason_id: { type: 'many2one', string: 'Lost Reason', relation: 'crm.lost.reason' },
  color: { type: 'integer', string: 'Color Index' },
  campaign_id: { type: 'many2one', string: 'Campaign', relation: 'utm.campaign' },
  medium_id: { type: 'many2one', string: 'Medium', relation: 'utm.medium' },
  source_id: { type: 'many2one', string: 'Source', relation: 'utm.source' },
  tag_ids: { type: 'many2many', string: 'Tags', relation: 'crm.tag' },
};

/** Scalar columns of Prisma CrmLead mapped from the Odoo field names above. */
const leadColumns = {
  name: 'name',
  active: 'active',
  type: 'type',
  priority: 'priority',
  contact_name: 'contactName',
  partner_name: 'partnerName',
  email_from: 'emailFrom',
  phone: 'phone',
  city: 'city',
  expected_revenue: 'expectedRevenue',
  probability: 'probability',
  date_deadline: 'dateDeadline',
  description: 'description',
  color: 'color',
};

/** Foreign-key columns of Prisma CrmLead. */
const leadMany2one = {
  stage_id: 'stageId',
  user_id: 'userId',
  team_id: 'teamId',
  partner_id: 'partnerId',
  company_id: 'companyId',
  state_id: 'stateId',
  country_id: 'countryId',
  lost_reason_id: 'lostReasonId',
  campaign_id: 'campaignId',
  medium_id: 'mediumId',
  source_id: 'sourceId',
};

/**
 * Odoo 20 field defaults (crm_lead.py:125, 130-132 with crm_stage.py:7-12,
 * 141, 143). The type and user_id defaults are derived from stored group
 * membership and the session user; no id is invented.
 */
const leadDefaults = {
  active: true,
  priority: '0',
  color: 0,
  expectedRevenue: 0,
  automatedProbability: 0,
  dateClosed: null,
};

/** crm.tag (sales_team/models/crm_tag.py): comodel of crm.lead.tag_ids. */
const crmTagTarget: RelationTargetWrites = {
  prismaModel: 'crmTag',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Tag Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    color: { type: 'integer', string: 'Color' },
  },
  translatedColumns: { name: 'name' },
  columns: { color: 'color' },
  // Odoo's random color default randint(1, 11) is intentionally not ported.
  defaults: {},
};

interface UserDelegate {
  findUnique(args: {
    readonly where: { readonly id: bigint };
    readonly select: Record<string, true>;
  }): Promise<{ readonly id: bigint } | null>;
}

function prismaOver(tx: WriteClient): PrismaService {
  return { client: tx } as unknown as PrismaService;
}

/** DB- and session-derived crm.lead defaults (crm_lead.py:107-110, 126-129, 339-343). */
export async function crmLeadDefaultValues(
  tx: WriteClient,
  values: Record<string, unknown>,
  mode: 'create' | 'default_get',
  sessionUserId?: bigint,
): Promise<Record<string, unknown>> {
  const derived: Record<string, unknown> = {};
  if (values.user_id === undefined && sessionUserId !== undefined) {
    const user = await delegateOf<UserDelegate>(tx, 'user').findUnique({
      where: { id: sessionUserId },
      select: { id: true },
    });
    if (user !== null) derived.userId = sessionUserId;
  }
  if (values.type === undefined) {
    const useLeads =
      sessionUserId !== undefined &&
      (await hasGroup(prismaOver(tx), sessionUserId, 'crm.group_use_lead'));
    derived.type = useLeads ? 'lead' : 'opportunity';
  }
  if (mode === 'create' && values.stage_id === undefined) {
    const found = findStageForTeam(await loadStages(tx), idOf(values.team_id) ?? null);
    if (found !== null) derived.stageId = found;
  }
  return derived;
}

/** Odoo's probability CHECK: 0 <= probability <= 100 (crm_lead.py:249-252). */
function validateLeadValues(values: Record<string, unknown>): void {
  const probability = values.probability;
  if (
    typeof probability === 'number' &&
    (!Number.isFinite(probability) || probability < 0 || probability > 100)
  ) {
    throw new BadRequestException('crm.lead.probability must be between 0 and 100');
  }
}

/**
 * crm.lead (addons/crm/models/crm_lead.py) writes: the scalar and many2one
 * columns of Prisma CrmLead, plus tag_ids over the CrmLeadTag join table.
 * Automated probability scoring, lead/opportunity conversion, mail/activity
 * side effects and detailed sales-team ACLs are intentionally not ported.
 */
export const crmLeadWrites: ModelWrites = {
  prismaModel: 'crmLead',
  columns: leadColumns,
  many2one: leadMany2one,
  defaults: leadDefaults,
  defaultValues: crmLeadDefaultValues,
  validateValues: validateLeadValues,
  many2many: {
    tag_ids: {
      joinModel: 'crmLeadTag',
      joinParentColumn: 'leadId',
      joinRelatedColumn: 'tagId',
      target: crmTagTarget,
    },
  },
  beforeWrite: crmLeadBeforeWrite,
  afterCreate: crmLeadAfterCreate,
  afterWrite: crmLeadAfterWrite,
  policy: 'internal',
};
