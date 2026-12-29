import type { PrismaService } from '@odoo/pkg-db';

import { isRecord } from './web.read.group';
import { loadPartnerVatGroupCodes } from './web.onchange.partner.vat';

import type { PartnerVatGroupCodes } from './web.onchange.partner.vat';

export interface PartnerRow {
  readonly type: string | null;
  readonly street: string | null;
  readonly street2: string | null;
  readonly postalCode: string | null;
  readonly city: string | null;
  readonly regionId: bigint | null;
  readonly countryId: bigint | null;
  readonly companyId: bigint | null;
  readonly commercialPartnerId: bigint | null;
}

export interface RegionRow {
  readonly countryId: bigint;
}

export interface CountryRow {
  readonly code: string;
}

type Finder = (args: Record<string, unknown>) => Promise<unknown>;

/** Lazily reads the stored columns the res.partner onchange handlers need. */
export class PartnerOnchangeData {
  readonly prisma: PrismaService;
  readonly client: Record<string, unknown>;
  private readonly partners = new Map<number, PartnerRow | null>();
  private readonly regions = new Map<number, RegionRow | null>();
  private readonly countries = new Map<number, CountryRow | null>();
  private groups?: Promise<PartnerVatGroupCodes>;

  constructor(prisma: PrismaService) {
    this.prisma = prisma;
    this.client = prisma.client as unknown as Record<string, unknown>;
  }

  private async findUnique(
    delegateName: string,
    id: number,
    select: Record<string, true>,
  ): Promise<Record<string, unknown> | null> {
    const delegate = this.client[delegateName];
    if (!isRecord(delegate) || typeof delegate.findUnique !== 'function') return null;
    const row = await (delegate.findUnique as Finder)({
      where: { id: BigInt(id) },
      select,
    });
    return isRecord(row) ? row : null;
  }

  async partner(id: number): Promise<PartnerRow | null> {
    if (this.partners.has(id)) return this.partners.get(id) ?? null;
    const row = await this.findUnique('partner', id, {
      type: true,
      street: true,
      street2: true,
      postalCode: true,
      city: true,
      regionId: true,
      countryId: true,
      companyId: true,
      commercialPartnerId: true,
    });
    const result = row === null ? null : (row as unknown as PartnerRow);
    this.partners.set(id, result);
    return result;
  }

  async region(id: number): Promise<RegionRow | null> {
    if (this.regions.has(id)) return this.regions.get(id) ?? null;
    const row = await this.findUnique('countryRegion', id, { countryId: true });
    const result = row === null ? null : (row as unknown as RegionRow);
    this.regions.set(id, result);
    return result;
  }

  async country(id: number): Promise<CountryRow | null> {
    if (this.countries.has(id)) return this.countries.get(id) ?? null;
    const row = await this.findUnique('country', id, { code: true });
    const result = row === null ? null : (row as unknown as CountryRow);
    this.countries.set(id, result);
    return result;
  }

  async vatGroupCodes(): Promise<PartnerVatGroupCodes> {
    this.groups ??= loadPartnerVatGroupCodes(this.prisma);
    return this.groups;
  }
}
