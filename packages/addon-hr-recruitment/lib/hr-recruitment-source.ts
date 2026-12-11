// Pure port of Odoo 20 hr.recruitment.source behavior.
// Source: odoo-old/addons/hr_recruitment/models/hr_recruitment_source.py
// (pinned 67611077d3ee). Mail alias creation, UTM references and DML stay in
// the caller: the UTM source relation is a gap
// (docs/diff/hr-recruitment-master.md).

export interface SourceHasDomainValues {
  /** `bool(source.alias_id)`. */
  readonly hasAlias: boolean;
  /** `source.alias_id.alias_domain_id`. */
  readonly aliasDomainId?: bigint | null;
  /** `source.job_id.company_id.alias_domain_id`. */
  readonly jobCompanyAliasDomainId?: bigint | null;
  /** `self.env.company.alias_domain_id`. */
  readonly companyAliasDomainId?: bigint | null;
}

/**
 * `_compute_has_domain` (:21-27): an alias uses its own domain; without an
 * alias the job company's domain or the current company's domain is used.
 */
export function computeHasDomain(values: SourceHasDomainValues): boolean {
  if (values.hasAlias) {
    return values.aliasDomainId != null;
  }
  return values.jobCompanyAliasDomainId != null || values.companyAliasDomainId != null;
}

export interface SourceAliasNameValues {
  /** `source.job_id.alias_name`. */
  readonly jobAliasName: string | null;
  /** `source.job_id.name`. */
  readonly jobName: string;
  /** `source.source_id.name`. */
  readonly sourceName: string;
}

/**
 * `create_alias` alias name (:42): `job.alias_name or job.name`, a plus sign,
 * then the source name. Mail alias sanitation stays in the caller.
 */
export function computeSourceAliasName(values: SourceAliasNameValues): string {
  return `${values.jobAliasName || values.jobName}+${values.sourceName}`;
}

export interface SourceAliasDefaultsValues {
  readonly jobId: bigint | null;
  readonly campaignId: bigint | null;
  readonly mediumId: bigint | null;
  readonly sourceId: bigint;
}

export interface SourceAliasDefaults {
  readonly jobId: bigint | null;
  readonly campaignId: bigint | null;
  readonly mediumId: bigint | null;
  readonly sourceId: bigint;
}

/**
 * `create_alias` alias defaults (:33-39): the applicant created through the
 * alias carries the job, campaign, medium and source ids. The UTM records are
 * looked up by the caller; the UTM source relation is a gap.
 */
export function getSourceAliasDefaults(values: SourceAliasDefaultsValues): SourceAliasDefaults {
  return {
    jobId: values.jobId,
    campaignId: values.campaignId,
    mediumId: values.mediumId,
    sourceId: values.sourceId,
  };
}

export interface AliasDomainValues {
  /** `source.job_id.company_id.alias_domain_id`. */
  readonly jobCompanyAliasDomainId: bigint | null;
  /** `self.env.company.alias_domain_id`. */
  readonly companyAliasDomainId: bigint | null;
}

/**
 * `create_alias` alias domain (:40): the job company's domain wins, else the
 * current company's.
 */
export function computeAliasDomainId(values: AliasDomainValues): bigint | null {
  return values.jobCompanyAliasDomainId ?? values.companyAliasDomainId;
}
