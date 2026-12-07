import { Injectable } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';
import {
  TAX_OPTION_CATALOG,
  optionsForCountry,
  validateOptionSet,
  type TaxOptionId,
} from '@odoo/pkg-tax';

/**
 * Company tax option policy (ADR 0012): which pkg-tax options a company
 * enables. The pkg-tax catalog is the contract: every id is validated here
 * before a row is written, and reading returns catalog order.
 *
 * Not an Odoo table: Odoo enables an override by installing the addon. A
 * company can disable any option; a later localization reload only inserts
 * missing rows, so it never re-enables a disabled option.
 */
@Injectable()
export class TaxOptionPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  /** The enabled set of a company in catalog order. */
  async getEnabled(companyId: bigint): Promise<readonly TaxOptionId[]> {
    const rows = await this.prisma.client.companyTaxOption.findMany({
      where: { companyId, enabled: true },
      select: { optionId: true },
    });
    return validateOptionSet(rows.map((row) => row.optionId));
  }

  /**
   * Replaces the company policy with `enabled`. The set is validated first
   * (unknown id or conflicting pair throws `TaxOptionError` with the pair),
   * so a rejected set writes nothing; the accepted set is stored in one
   * transaction, with a row for every catalog option (disabled ones too).
   */
  async setEnabled(companyId: bigint, enabled: Iterable<string>): Promise<readonly TaxOptionId[]> {
    const ordered = validateOptionSet(enabled);
    const wanted = new Set<TaxOptionId>(ordered);
    await this.prisma.client.$transaction(
      TAX_OPTION_CATALOG.map((option) =>
        this.prisma.client.companyTaxOption.upsert({
          where: { companyId_optionId: { companyId, optionId: option.id } },
          create: { companyId, optionId: option.id, enabled: wanted.has(option.id) },
          update: { enabled: wanted.has(option.id) },
        }),
      ),
    );
    return ordered;
  }

  /**
   * Enables the default options of a country's localization (the loader calls
   * this). Only missing rows are inserted: a company that disabled one keeps
   * its choice on reload. Returns the country's defaults in catalog order.
   */
  async enableLocalizationDefaults(
    companyId: bigint,
    countryCode: string,
  ): Promise<readonly TaxOptionId[]> {
    const defaults = optionsForCountry(countryCode);
    if (defaults.length > 0) {
      await this.prisma.client.companyTaxOption.createMany({
        data: defaults.map((optionId) => ({ companyId, optionId, enabled: true })),
        skipDuplicates: true,
      });
    }
    return defaults;
  }
}
