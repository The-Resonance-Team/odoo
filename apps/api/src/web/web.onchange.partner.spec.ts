import { describe, expect, test } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { prismaWith } from './web.spec-support';
import { callModel } from './web.orm';

interface PartnerFixture {
  readonly id: bigint;
  readonly type: string | null;
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly postalCode?: string | null;
  readonly city?: string | null;
  readonly regionId?: bigint | null;
  readonly countryId?: bigint | null;
  readonly companyId?: bigint | null;
  readonly commercialPartnerId?: bigint | null;
}

const PARTNERS: readonly PartnerFixture[] = [
  {
    id: 10n,
    type: 'contact',
    street: '1 Main St',
    street2: 'Suite 2',
    postalCode: '10001',
    city: 'New York',
    regionId: 7n,
    countryId: 2n,
    companyId: 3n,
    commercialPartnerId: 10n,
  },
  { id: 11n, type: 'company', countryId: 4n, commercialPartnerId: 11n },
  { id: 12n, type: 'contact', commercialPartnerId: 12n }, // no address fields set
  {
    id: 13n,
    type: 'contact',
    street: '2 Queen St',
    city: 'Toronto',
    countryId: 3n,
    companyId: 3n,
    commercialPartnerId: 13n,
  },
  { id: 20n, type: 'invoice', commercialPartnerId: 20n },
];

const REGIONS: ReadonlyMap<number, bigint> = new Map([
  [7, 2n], // NY -> US (2)
  [8, 3n], // -> CA (3)
]);

const COUNTRIES: ReadonlyMap<number, string> = new Map([
  [2, 'US'],
  [3, 'CA'],
  [4, 'BE'],
  [5, 'FR'],
  [6, 'DE'],
]);

const EU_COUNTRY_IDS = new Set([4n, 5n, 6n]);
const EU_PREFIX_COUNTRY_IDS = new Set([4n, 5n]); // BE, FR (DE is EU but not EU_PREFIX)

function fixturePrisma(): PrismaService {
  return prismaWith({
    partner: {
      findUnique: async ({ where }: { where: { id: bigint } }) =>
        PARTNERS.find((row) => row.id === where.id) ?? null,
    },
    countryRegion: {
      findUnique: async ({ where }: { where: { id: bigint } }) => {
        const countryId = REGIONS.get(Number(where.id));
        return countryId === undefined ? null : { id: where.id, countryId };
      },
    },
    country: {
      findUnique: async ({ where }: { where: { id: bigint } }) => {
        const code = COUNTRIES.get(Number(where.id));
        return code === undefined ? null : { id: where.id, code };
      },
      findMany: async ({ where }: { where: { id: { in: bigint[] } } }) =>
        where.id.in
          .filter((id) => COUNTRIES.has(Number(id)))
          .map((id) => ({ id, code: COUNTRIES.get(Number(id)) })),
    },
    countryGroup: {
      findMany: async () => [
        { id: 1n, code: 'EU' },
        { id: 2n, code: 'EU_PREFIX' },
      ],
    },
    countryGroupMember: {
      findMany: async () => [
        ...[...EU_COUNTRY_IDS].map((countryId) => ({ countryId, groupId: 1n })),
        ...[...EU_PREFIX_COUNTRY_IDS].map((countryId) => ({ countryId, groupId: 2n })),
      ],
    },
  });
}

const SPEC: Record<string, unknown> = {
  name: {},
  type: {},
  street: {},
  street2: {},
  zip: {},
  city: {},
  state_id: {},
  country_id: {},
  parent_id: {},
  company_id: {},
  commercial_partner_id: {},
  is_company: {},
  vat: {},
};

async function onchange(
  values: Record<string, unknown>,
  fieldNames: readonly string[],
  spec: Record<string, unknown> = SPEC,
  ids: readonly number[] = [],
): Promise<Record<string, unknown>> {
  return (await callModel(
    fixturePrisma(),
    {
      model: 'res.partner',
      method: 'onchange',
      args: [ids, values, [...fieldNames], spec],
      kwargs: { context: {} },
    },
    1n,
  )) as Record<string, unknown>;
}

// Odoo 20: addons/web/models/models.py:2236 (onchange),
// odoo/addons/base/models/res_partner.py:628-656, 1405-1407, 1555-1582.
describe('res.partner onchange', () => {
  test('parent_id copies the parent address, company_id and commercial_partner_id for contacts', async () => {
    expect(await onchange({ parent_id: 10, type: 'contact' }, ['parent_id'])).toEqual({
      value: {
        street: '1 Main St',
        street2: 'Suite 2',
        zip: '10001',
        city: 'New York',
        state_id: 7,
        country_id: 2,
        company_id: 3,
        commercial_partner_id: 10,
      },
      warning: false,
    });
  });

  test('origin type wins: an invoice address does not copy the parent address, but company still cascades', async () => {
    expect(await onchange({ parent_id: 10, type: 'contact' }, ['parent_id'], SPEC, [20])).toEqual({
      value: { company_id: 3, commercial_partner_id: 10 },
      warning: false,
    });
  });

  test('a parent without address values copies no address fields', async () => {
    expect(await onchange({ parent_id: 12 }, ['parent_id'])).toEqual({
      value: { commercial_partner_id: 12 },
      warning: false,
    });
  });

  test('changing company_id on a child resets it to the parent company', async () => {
    expect(await onchange({ parent_id: 10, company_id: 99 }, ['company_id'])).toEqual({
      value: { company_id: 3 },
      warning: false,
    });
  });

  test('_onchange_country_id clears the state when it belongs to another country', async () => {
    expect(await onchange({ country_id: 3, state_id: 7 }, ['country_id'])).toEqual({
      value: { state_id: false },
      warning: false,
    });
  });

  test('_onchange_country_id keeps the state when the country matches', async () => {
    expect(await onchange({ country_id: 2, state_id: 7 }, ['country_id'])).toEqual({
      value: {},
      warning: false,
    });
  });

  test('_onchange_state aligns country_id with the state country', async () => {
    expect(await onchange({ country_id: 2, state_id: 8 }, ['state_id'])).toEqual({
      value: { country_id: 3 },
      warning: false,
    });
  });

  test('parent address copy resets an incompatible state and triggers the recursive pass', async () => {
    expect(await onchange({ parent_id: 13, state_id: 7, country_id: 2 }, ['parent_id'])).toEqual({
      value: {
        street: '2 Queen St',
        city: 'Toronto',
        state_id: false,
        country_id: 3,
        company_id: 3,
        commercial_partner_id: 13,
      },
      warning: false,
    });
  });

  test('_onchange_vat normalizes with the country prefix from stored EU_PREFIX groups', async () => {
    expect(await onchange({ country_id: 4, vat: 'be 0477.747.2701' }, ['vat'])).toEqual({
      value: { vat: 'BE04777472701', is_company: true },
      warning: false,
    });
    expect(await onchange({ country_id: 4, vat: '0477.747.2701' }, ['vat'])).toEqual({
      value: { vat: 'BE04777472701', is_company: true },
      warning: false,
    });
    expect(await onchange({ country_id: 5, vat: '12 345678901' }, ['vat'])).toEqual({
      value: { vat: 'FR12345678901', is_company: true },
      warning: false,
    });
  });

  test('_onchange_vat uses the commercial partner country when parent_id is set', async () => {
    expect(await onchange({ parent_id: 11, country_id: 2, vat: '0477.747.2701' }, ['vat'])).toEqual(
      { value: { vat: 'BE04777472701' }, warning: false },
    );
  });

  test('_onchange_vat leaves placeholders, short vats and country-less vats untouched', async () => {
    for (const vat of ['/', 'na', 'NA']) {
      // eslint-disable-next-line no-await-in-loop -- each case is checked in order
      expect(await onchange({ country_id: 4, vat }, ['vat'])).toEqual({
        value: {},
        warning: false,
      });
    }
    // A 2-letter VAT is returned unchanged, but _compute_has_vat sets is_company.
    expect(await onchange({ country_id: 4, vat: 'BE' }, ['vat'])).toEqual({
      value: { is_company: true },
      warning: false,
    });
    // Without a country, _run_vat_checks returns the VAT unchanged.
    expect(await onchange({ vat: 'BE04777472701' }, ['vat'])).toEqual({
      value: { is_company: true },
      warning: false,
    });
  });

  test('computed is_company tracks has_vat on the first call (empty field_names)', async () => {
    expect(
      await onchange({ vat: 'BE04777472701' }, [], {
        vat: {},
        is_company: {},
        commercial_partner_id: {},
      }),
    ).toEqual({
      value: {
        vat: 'BE04777472701',
        is_company: true,
        commercial_partner_id: false,
      },
      warning: false,
    });
  });

  test('returns only requested changed fields, never a domain key', async () => {
    const result = await onchange({ country_id: 3, state_id: 7, name: 'Alice' }, ['country_id'], {
      name: {},
      country_id: {},
      state_id: {},
    });
    expect(result).toEqual({ value: { state_id: false }, warning: false });
    expect('domain' in result).toBe(false);
  });

  test('an unknown field_name returns {} like Odoo', async () => {
    expect(await onchange({ name: 'A' }, ['not_a_field'])).toEqual({});
  });

  test('invalid values still fail validation before recomputation', async () => {
    await expect(
      callModel(
        fixturePrisma(),
        { model: 'res.partner', method: 'onchange', args: [[], { color: 'red' }, [], SPEC] },
        1n,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
