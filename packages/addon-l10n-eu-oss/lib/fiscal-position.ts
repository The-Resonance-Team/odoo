/**
 * EU OSS fiscal-position decisions, ported from Odoo 20 `l10n_eu_oss`.
 */

/** Xml id of the EU VAT country group (`account.europe_vat`). */
export const EU_VAT_COUNTRY_GROUP_XML_ID = 'account.europe_vat';

/**
 * The fields of an `account.fiscal.position` that drive the OSS decisions.
 * Company and country filters are identity, not decisions, and stay with the
 * caller.
 */
export interface EuFiscalPositionFlags {
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly foreignVat: string | null | undefined;
  readonly countryGroupXmlId?: string | null;
}

/**
 * The EU B2C position search of `_map_eu_taxes`.
 * Source: `res_company.py:49-54`.
 */
export function isEuB2cFiscalPosition(position: EuFiscalPositionFlags): boolean {
  return (
    position.autoApply &&
    !position.vatRequired &&
    position.countryGroupXmlId === EU_VAT_COUNTRY_GROUP_XML_ID
  );
}

/**
 * The EU B2B position search of `_map_eu_taxes`.
 * Source: `res_company.py:64-69`.
 */
export function isEuB2bFiscalPosition(position: EuFiscalPositionFlags): boolean {
  return (
    position.autoApply &&
    position.vatRequired &&
    position.countryGroupXmlId === EU_VAT_COUNTRY_GROUP_XML_ID
  );
}

/**
 * The OSS position search for one destination country; company and country
 * equality are caller filters.
 * Source: `res_company.py:89-94`.
 */
export function isOssFiscalPosition(position: EuFiscalPositionFlags): boolean {
  return position.autoApply && !position.vatRequired && !position.foreignVat;
}

/** Sequences to bump: `>= from` when inclusive, `> from` otherwise. */
export interface OssSequenceBump {
  readonly from: number;
  readonly inclusive: boolean;
}

/** Where the OSS position goes and which existing positions move down. */
export interface OssSequenceDecision {
  readonly ossSequence: number;
  /** Amount added to every bumped position. */
  readonly offset: number;
  readonly bump: OssSequenceBump | null;
}

export interface OssSequenceInput {
  /** Sequence of the EU B2C position, when one exists. */
  readonly euB2cSequence?: number | null;
  /** Sequence of the EU B2B position, when one exists and there is no B2C. */
  readonly euB2bSequence?: number | null;
  /** Highest sequence of the company's positions, when neither exists. */
  readonly maxSequence?: number | null;
}

/**
 * Sequence and bump plan of the OSS fiscal position:
 * - after an EU B2C position: take its sequence and bump it and everything above;
 * - after an EU B2B position: take its sequence + 1 and bump everything above it;
 * - otherwise: one after the highest position (an empty search gives 1).
 * Source: `res_company.py:55-85`.
 */
export function ossFiscalPositionSequence(input: OssSequenceInput): OssSequenceDecision {
  if (input.euB2cSequence != null) {
    return {
      ossSequence: input.euB2cSequence,
      offset: 1,
      bump: { from: input.euB2cSequence, inclusive: true },
    };
  }
  if (input.euB2bSequence != null) {
    return {
      ossSequence: input.euB2bSequence + 1,
      offset: 2,
      bump: { from: input.euB2bSequence, inclusive: false },
    };
  }
  return { ossSequence: (input.maxSequence ?? 0) + 1, offset: 1, bump: null };
}

/**
 * The sequence of one position after the bump loop
 * (`for fp in to_bump: fp.sequence += offset`).
 * Source: `res_company.py:84-85`.
 */
export function bumpedSequence(sequence: number, decision: OssSequenceDecision): number {
  const { bump, offset } = decision;
  if (!bump) return sequence;
  const selected = bump.inclusive ? sequence >= bump.from : sequence > bump.from;
  return selected ? sequence + offset : sequence;
}

/** Name of the created OSS fiscal position. Source: `res_company.py:97`. */
export function ossFiscalPositionName(countryName: string): string {
  return `OSS B2C ${countryName}`;
}
