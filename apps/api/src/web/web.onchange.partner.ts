import type { PrismaService } from '@odoo/pkg-db';

import { PartnerOnchangeData } from './web.onchange.partner.data';
import { formatPartnerVat } from './web.onchange.partner.vat';

import type { ModelDescriptor } from './web.models';

/** Odoo form-state values: many2one and empty char are numbers or false. */
type FormValues = Record<string, unknown>;

export interface PartnerOnchangeInput {
  /** Sanitized incoming form values. */
  readonly values: FormValues;
  /** Modified field names (empty on Odoo's first call). */
  readonly fieldNames: readonly string[];
  /** Requested view fields; omitted means all simple partner fields. */
  readonly fieldsSpec: Record<string, unknown> | undefined;
  /** The record ids sent by the client (one id when editing an existing record). */
  readonly ids: readonly number[];
  /** True when fieldNames is empty (Odoo's first_call). */
  readonly firstCall: boolean;
}

export interface OnchangeResult {
  readonly value: Record<string, unknown>;
  readonly warning: false;
}

const PARTNER_DEFAULTS: FormValues = { type: 'contact', active: true, color: 0 };
const MAX_PASSES = 10;

// Odoo 20: addons/base/models/res_partner.py, @api.onchange registration order.
const ONCHANGE_METHODS: Readonly<Record<string, readonly string[]>> = {
  parent_id: ['onchange_parent_id', '_onchange_company_id'],
  country_id: ['_onchange_country_id', '_onchange_vat'],
  state_id: ['_onchange_state'],
  company_id: ['_onchange_company_id'],
  vat: ['_onchange_vat'],
};

function asId(value: unknown): number | null {
  if (typeof value === 'bigint' && value > 0n) return Number(value);
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}

function asText(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function isEmpty(value: unknown): boolean {
  return value === false || value === null || value === undefined || value === '';
}

function equalValues(a: unknown, b: unknown): boolean {
  return a === b || (isEmpty(a) && isEmpty(b));
}

/** onchange_parent_id (res_partner.py:628-641): copy the parent's address for contacts. */
async function onchangeParentId(
  values: FormValues,
  originType: string | null,
  data: PartnerOnchangeData,
): Promise<FormValues> {
  const parentId = asId(values.parent_id);
  if (parentId === null || (originType ?? asText(values.type) ?? 'contact') !== 'contact') {
    return {};
  }
  const parent = await data.partner(parentId);
  if (parent === null) return {};
  const address: FormValues = {
    street: parent.street ?? false,
    street2: parent.street2 ?? false,
    zip: parent.postalCode ?? false,
    city: parent.city ?? false,
    state_id: asId(parent.regionId) ?? false,
    country_id: asId(parent.countryId) ?? false,
  };
  // _get_address_values (res_partner.py:713-719) returns {} if no address field is set.
  return Object.values(address).some((value) => !isEmpty(value)) ? address : {};
}

/** _onchange_company_id (res_partner.py:653-656): mirror the parent's company. */
async function onchangeCompanyId(
  values: FormValues,
  data: PartnerOnchangeData,
): Promise<FormValues> {
  const parentId = asId(values.parent_id);
  if (parentId === null) return {};
  const parent = await data.partner(parentId);
  return { company_id: asId(parent?.companyId) ?? false };
}

/** _onchange_country_id (res_partner.py:643-646): clear a state from another country. */
async function onchangeCountryId(
  values: FormValues,
  data: PartnerOnchangeData,
): Promise<FormValues> {
  const countryId = asId(values.country_id);
  if (countryId === null) return {};
  const stateId = asId(values.state_id);
  const stateCountryId = asId(stateId === null ? null : (await data.region(stateId))?.countryId);
  return stateCountryId === countryId ? {} : { state_id: false };
}

/** _onchange_state (res_partner.py:648-651): align country_id with the state. */
async function onchangeState(values: FormValues, data: PartnerOnchangeData): Promise<FormValues> {
  const stateId = asId(values.state_id);
  if (stateId === null) return {};
  const stateCountryId = asId((await data.region(stateId))?.countryId);
  if (stateCountryId === null || asId(values.country_id) === stateCountryId) return {};
  return { country_id: stateCountryId };
}

/** _onchange_vat (res_partner.py:1405-1407, _check_vat with validation=False). */
async function onchangeVat(values: FormValues, data: PartnerOnchangeData): Promise<FormValues> {
  const vat = asText(values.vat);
  if (vat === null) return {};
  let countryId = asId(values.country_id);
  const parentId = asId(values.parent_id);
  if (parentId !== null) {
    // _check_vat (res_partner.py:1410-1416) reads the commercial partner's country.
    const parent = await data.partner(parentId);
    const commercialId = asId(parent?.commercialPartnerId ?? null) ?? parentId;
    const commercial = commercialId === parentId ? parent : await data.partner(commercialId);
    countryId = asId(commercial?.countryId ?? null);
  }
  if (countryId === null) return {};
  const country = await data.country(countryId);
  if (country === null) return {};
  const formatted = formatPartnerVat(country.code, vat, await data.vatGroupCodes());
  return formatted === vat ? {} : { vat: formatted };
}

/** Recomputes commercial_partner_id and is_company (res_partner.py:603-608, 955-961). */
async function computePartnerComputed(
  values: FormValues,
  ids: readonly number[],
  data: PartnerOnchangeData,
): Promise<FormValues> {
  const parentId = asId(values.parent_id);
  let commercialId: number | false = false;
  if (parentId !== null) {
    const parent = await data.partner(parentId);
    commercialId = asId(parent?.commercialPartnerId ?? null) ?? parentId;
  } else if (ids.length === 1) {
    commercialId = ids[0];
  }
  const vat = asText(values.vat);
  const hasVat = vat !== null && vat !== '/' && vat !== 'na' && vat !== 'NA';
  return { commercial_partner_id: commercialId, is_company: commercialId === false && hasVat };
}

async function applyMethod(
  method: string,
  values: FormValues,
  originType: string | null,
  data: PartnerOnchangeData,
): Promise<FormValues> {
  switch (method) {
    case 'onchange_parent_id':
      return await onchangeParentId(values, originType, data);
    case '_onchange_company_id':
      return await onchangeCompanyId(values, data);
    case '_onchange_country_id':
      return await onchangeCountryId(values, data);
    case '_onchange_state':
      return await onchangeState(values, data);
    case '_onchange_vat':
      return await onchangeVat(values, data);
    default:
      return {};
  }
}

/**
 * Odoo-faithful res.partner onchange over the five @api.onchange methods and the
 * computed commercial_partner_id/is_company fields.
 * Odoo 20: addons/web/models/models.py:2236 (onchange), res_partner.py:628-656, 1405-1407.
 */
export async function partnerOnchange(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  input: PartnerOnchangeInput,
): Promise<OnchangeResult> {
  const data = new PartnerOnchangeData(prisma);
  const simpleFields = Object.entries(descriptor.fields)
    .filter(([, field]) => field.type !== 'one2many' && field.type !== 'many2many')
    .map(([name]) => name);
  const requested =
    input.fieldsSpec !== undefined && Object.keys(input.fieldsSpec).length > 0
      ? Object.keys(input.fieldsSpec).filter((name) => name !== 'id' && name in descriptor.fields)
      : simpleFields;

  // Odoo web/models.py:2345-2367: snapshot0 is taken with changed fields set to
  // False (so dependent computed fields reflect the pre-change state), then the
  // changed fields themselves are refreshed to their form values.
  const initial: FormValues = { ...PARTNER_DEFAULTS, ...input.values };
  for (const name of input.fieldNames) initial[name] = false;
  const changed: FormValues = {};
  for (const name of input.fieldNames) changed[name] = input.values[name] ?? false;
  const snapshot0: FormValues = {
    ...initial,
    ...(await computePartnerComputed(initial, input.ids, data)),
    ...changed,
  };
  const values: FormValues = { ...snapshot0 };
  const originType =
    input.ids.length === 1 ? ((await data.partner(input.ids[0]))?.type ?? null) : null;

  const done = new Set<string>();
  let todo: string[] = input.firstCall
    ? [...new Set([...input.fieldNames, ...requested])]
    : [...input.fieldNames];
  for (let pass = 0; pass < MAX_PASSES && todo.length > 0; pass++) {
    const visited = new Set<string>();
    for (const fieldName of todo) {
      for (const method of ONCHANGE_METHODS[fieldName] ?? []) {
        if (visited.has(method)) continue;
        visited.add(method);
        // eslint-disable-next-line no-await-in-loop -- each method sees the previous method's values
        Object.assign(values, await applyMethod(method, values, originType, data));
      }
      done.add(fieldName);
    }
    // eslint-disable-next-line no-await-in-loop -- onchange passes run sequentially
    Object.assign(values, await computePartnerComputed(values, input.ids, data));
    if (input.firstCall) break;
    todo = requested.filter(
      (name) => !done.has(name) && !equalValues(snapshot0[name], values[name]),
    );
  }

  const value: Record<string, unknown> = {};
  for (const name of requested) {
    if (name === 'id') continue;
    const after = values[name] ?? false;
    if (input.firstCall || !equalValues(snapshot0[name], after)) value[name] = after;
  }
  return { value, warning: false };
}
