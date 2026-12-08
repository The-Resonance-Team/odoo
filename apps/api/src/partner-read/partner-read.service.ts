import { Injectable } from '@nestjs/common';
import {
  computeCommercialPartner,
  computePartnerDisplayName,
  displayAddress,
  getPartnerCompleteName,
} from '@odoo/addon-base';
import { PrismaService } from '@odoo/pkg-db';

import { assertId, assertOptionalId, pageBounds } from '../common/read-input';
import { resolveTranslatedText } from '../common/translated-text';

import type {
  AddressParts,
  CommercialPartnerNode,
  PartnerDisplayNameValues,
} from '@odoo/addon-base';
import type {
  PartnerListInput,
  PartnerPage,
  PartnerReadInput,
  PartnerReadOptions,
  PartnerReadResult,
} from './partner-read.types';

const PARTNER_SELECT = {
  id: true,
  name: true,
  type: true,
  isCompany: true,
  active: true,
  companyId: true,
  parentId: true,
  email: true,
  phone: true,
  taxIdentifier: true,
  street: true,
  street2: true,
  postalCode: true,
  city: true,
  country: { select: { code: true, name: true, addressFormat: true } },
  region: { select: { code: true, name: true } },
} as const;

interface PartnerRow {
  readonly id: bigint;
  readonly name: string | null;
  readonly type: string | null;
  readonly isCompany: boolean | null;
  readonly active: boolean | null;
  readonly companyId: bigint | null;
  readonly parentId: bigint | null;
  readonly email: string | null;
  readonly phone: string | null;
  readonly taxIdentifier: string | null;
  readonly street: string | null;
  readonly street2: string | null;
  readonly postalCode: string | null;
  readonly city: string | null;
  readonly country: { code: string; name: unknown; addressFormat: string | null } | null;
  readonly region: { code: string; name: string } | null;
}

interface ChainNode extends CommercialPartnerNode {
  readonly name: string | null;
}

/** Company record rule, simplified to exact company or shared (company_id NULL). */
function companyScope(companyId: bigint | undefined): {
  OR?: [{ companyId: bigint }, { companyId: null }];
} {
  return companyId === undefined ? {} : { OR: [{ companyId }, { companyId: null }] };
}

/**
 * Read-only partner master data (res.partner) through Prisma, normalized with
 * the pure addon-base ports: display/complete name, address formatting and
 * commercial-entity resolution. No write, no route, no authorization of its
 * own: the caller must be trusted internal code.
 *
 * Company scope is a read filter, not a security boundary. It keeps the
 * exact-company and shared rows of Odoo's multi-company rule but does not
 * model partner_share or the company hierarchy (company_id parent_of), which
 * remain unknown.
 */
@Injectable()
export class PartnerReadService {
  constructor(private readonly prisma: PrismaService) {}

  async getPartner(input: PartnerReadInput): Promise<PartnerReadResult | null> {
    const id = assertId(input.id, 'id');
    const companyId = assertOptionalId(input.companyId, 'companyId');
    const row = await this.prisma.client.partner.findFirst({
      where: { id, ...companyScope(companyId) },
      select: PARTNER_SELECT,
    });
    if (row === null) return null;
    const chain = await this.loadChain([row]);
    return this.toResult(row, chain, input);
  }

  async listPartners(input: PartnerListInput = {}): Promise<PartnerPage> {
    const companyId = assertOptionalId(input.companyId, 'companyId');
    const { limit, offset } = pageBounds(input.limit, input.offset);
    const where = {
      ...companyScope(companyId),
      ...(input.activeOnly === false ? {} : { active: true }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.client.partner.findMany({
        where,
        select: PARTNER_SELECT,
        orderBy: { id: 'asc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.partner.count({ where }),
    ]);
    const chain = await this.loadChain(rows);
    return {
      items: rows.map((row) => this.toResult(row, chain, input)),
      total,
      limit,
      offset,
    };
  }

  /**
   * Parents needed by computeCommercialPartner, loaded level by level and
   * keyed by id. A visited set terminates on a stored cycle; the addon
   * function then reports it instead of recursing forever.
   */
  private async loadChain(
    seed: readonly { id: bigint; parentId: bigint | null; name: string | null }[],
  ): Promise<ReadonlyMap<bigint, ChainNode>> {
    const chain = new Map<bigint, ChainNode>();
    for (const node of seed) chain.set(node.id, node);
    await this.extendChain(chain);
    return chain;
  }

  /** One level per call: load every still-missing parent, then recurse. */
  private async extendChain(chain: Map<bigint, ChainNode>): Promise<void> {
    const pending = [
      ...new Set(
        [...chain.values()]
          .map((node) => node.parentId)
          .filter((id): id is bigint => id != null && !chain.has(id)),
      ),
    ];
    if (pending.length === 0) return;
    const rows = await this.prisma.client.partner.findMany({
      where: { id: { in: pending } },
      select: { id: true, parentId: true, name: true },
    });
    for (const row of rows) {
      if (!chain.has(row.id)) chain.set(row.id, row);
    }
    await this.extendChain(chain);
  }

  private toResult(
    row: PartnerRow,
    chain: ReadonlyMap<bigint, ChainNode>,
    options: PartnerReadOptions,
  ): PartnerReadResult {
    const language = options.language ?? 'en_US';
    const commercialPartnerId = computeCommercialPartner(row.id, chain);
    const commercialCompanyName = chain.get(commercialPartnerId)?.name ?? null;
    const parentName = row.parentId === null ? null : (chain.get(row.parentId)?.name ?? null);
    const countryName = resolveTranslatedText(row.country?.name, language);
    const parts: AddressParts = {
      street: row.street,
      street2: row.street2,
      zip: row.postalCode,
      city: row.city,
      stateCode: row.region?.code ?? null,
      stateName: row.region?.name ?? null,
      countryCode: row.country?.code ?? null,
      countryName,
      parentName: commercialCompanyName,
      hasParent: row.parentId !== null,
      countryAddressFormat: row.country?.addressFormat ?? null,
    };
    const address = displayAddress(parts);
    const values: PartnerDisplayNameValues = {
      id: row.id,
      name: row.name,
      type: row.type,
      isCompany: row.isCompany,
      parentId: row.parentId,
      parentName,
      commercialCompanyName,
      email: row.email,
      address,
      // res.partner.vat is tax_identifier in the rewrite schema.
      identifier: row.taxIdentifier,
    };
    return {
      id: row.id,
      name: row.name,
      type: row.type,
      isCompany: row.isCompany,
      active: row.active,
      companyId: row.companyId,
      parentId: row.parentId,
      commercialPartnerId,
      completeName: getPartnerCompleteName(values, options.display),
      displayName: computePartnerDisplayName(values, options.display),
      address,
      addressWithoutName: displayAddress(parts, { withoutName: true }),
      email: row.email,
      phone: row.phone,
      countryCode: row.country?.code ?? null,
    };
  }
}
