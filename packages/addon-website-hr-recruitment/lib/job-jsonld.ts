// Pure ports of the website_hr_recruitment structured data.
// Source: odoo-old/addons/website_hr_recruitment/models/hr_job.py:173-247
// (pinned Odoo 20 checkout). The supporting postal-address and date
// serializers are addons/website/models/mixins.py:428-465; text_from_html
// (addons/website/tools.py:70-95) is an input because HTML parsing is outside
// this addon's behavior.

export interface CountryRef {
  /** `country_id.code`; may be unset. */
  readonly code: string | null;
  readonly name: string;
}

export interface CompanyRef {
  readonly id: bigint;
  readonly name: string;
}

export interface PostalAddressValues {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly stateCode?: string | null;
  readonly countryCode?: string | null;
}

/**
 * A date/datetime value as Odoo's Python types distinguish them: a `date` has
 * no time, a `datetime` is tz-naive UTC.
 */
export type OdooDateValue =
  | { readonly kind: 'date'; readonly value: string }
  | { readonly kind: 'datetime'; readonly value: Date }
  | null;

/**
 * `_to_iso_datetime` (addons/website/models/mixins.py:449-465): a datetime is
 * serialized as UTC with seconds precision, a date as-is, a falsy value gives
 * null.
 */
export function toIsoDatetime(value: OdooDateValue): string | null {
  if (!value) {
    return null;
  }
  if (value.kind === 'date') {
    return value.value;
  }
  return `${value.value.toISOString().slice(0, 19)}+00:00`;
}

/**
 * `_build_postaladdress_jsonld_vals` (addons/website/models/mixins.py:428-447):
 * a schema.org PostalAddress from the filled partner fields, or {} when none
 * is filled. The street is street and street2 joined by ', '.
 */
export function buildPostalAddressJsonld(partner: PostalAddressValues): Record<string, string> {
  const street = [partner.street, partner.street2].filter(Boolean).join(', ');
  const postal: Record<string, string> = {};
  if (street) {
    postal.streetAddress = street;
  }
  if (partner.city) {
    postal.addressLocality = partner.city;
  }
  if (partner.zip) {
    postal.postalCode = partner.zip;
  }
  if (partner.stateCode) {
    postal.addressRegion = partner.stateCode;
  }
  if (partner.countryCode) {
    postal.addressCountry = partner.countryCode;
  }
  return Object.keys(postal).length ? { '@type': 'PostalAddress', ...postal } : {};
}

const EMPLOYMENT_TYPES = new Map<string, string>([
  ['Permanent', 'FULL_TIME'],
  ['Temporary', 'TEMPORARY'],
  ['Interim', 'TEMPORARY'],
  ['Seasonal', 'TEMPORARY'],
  ['Full-Time', 'FULL_TIME'],
  ['Part-Time', 'PART_TIME'],
  ['Intern', 'INTERN'],
  ['Student', 'INTERN'],
  ['Apprenticeship', 'INTERN'],
  ['Thesis', 'INTERN'],
  ['Statutory', 'OTHER'],
  ['Employee', 'FULL_TIME'],
]);

/**
 * The employmentType mapping of `_prepare_jsonld_vals`
 * (models/hr_job.py:199-213): a known contract type name maps to its
 * schema.org value, an unknown one to OTHER.
 */
export function employmentTypeForContract(contractTypeName: string): string {
  return EMPLOYMENT_TYPES.get(contractTypeName) ?? 'OTHER';
}

export interface JobPostingValues {
  readonly jobId: bigint;
  readonly name: string;
  /** `job.website_description`; only its truthiness is read. */
  readonly websiteDescription: string | null;
  /** `text_from_html(job.website_description, True)` (addons/website/tools.py:70-95). */
  readonly descriptionText: string;
  readonly baseUrl: string;
  readonly jobUrl: string;
  /** `job.address_id`, null when the job has no address (it is remote). */
  readonly address: PostalAddressValues | null;
  /** `job.company_id.country_id`, null when unset. */
  readonly companyCountry: CountryRef | null;
  readonly publishedDate: OdooDateValue;
  readonly noOfRecruitment: number;
  /** `job.employee_type_id.name`, null when no type is set. */
  readonly contractTypeName: string | null;
  readonly departmentName: string | null;
  /** `job.department_id.company_id`, null when unset. */
  readonly departmentCompany: CompanyRef | null;
}

/**
 * `_prepare_jsonld_vals` (models/hr_job.py:173-236): the JobPosting schema
 * values, or null when the description is empty or a remote job has no company
 * country to advertise (JobPosting needs a resolvable location).
 */
export function prepareJobPostingJsonld(input: JobPostingValues): Record<string, unknown> | null {
  const isRemote = input.address === null;
  if (!input.websiteDescription || (isRemote && !input.companyCountry)) {
    return null;
  }

  const vals: Record<string, unknown> = {
    '@type': 'JobPosting',
    '@id': `${input.jobUrl}/#jobposting`,
    title: input.name,
    url: input.jobUrl,
    description: input.descriptionText,
    directApply: true,
    hiringOrganization: {
      '@id': `${input.baseUrl}/#organization`,
    },
  };
  const datePosted = toIsoDatetime(input.publishedDate);
  if (datePosted) {
    vals.datePosted = datePosted;
  }
  if (input.noOfRecruitment) {
    vals.totalJobOpenings = input.noOfRecruitment;
  }
  if (input.contractTypeName !== null) {
    vals.employmentType = employmentTypeForContract(input.contractTypeName);
  }
  if (input.departmentName) {
    vals.occupationalCategory = input.departmentName;
  }
  if (input.departmentCompany) {
    vals.identifier = {
      '@type': 'PropertyValue',
      name: input.departmentCompany.name,
      value: `${input.departmentCompany.id}-${input.jobId}`,
    };
  }
  if (isRemote) {
    vals.jobLocationType = 'TELECOMMUTE';
    vals.applicantLocationRequirements = {
      '@type': 'Country',
      name: input.companyCountry?.name,
    };
  } else {
    const jobLocation: Record<string, unknown> = { '@type': 'Place' };
    const address = input.address ? buildPostalAddressJsonld(input.address) : {};
    if (Object.keys(address).length) {
      // Fall back to the company country when the office has none set.
      if (!('addressCountry' in address) && input.companyCountry?.code) {
        address.addressCountry = input.companyCountry.code;
      }
      jobLocation.address = address;
    }
    vals.jobLocation = jobLocation;
  }
  return vals;
}

/**
 * `_get_jsonld_dict` (models/hr_job.py:238-247): a detail page adds the job
 * schema when it exists; a listing page with records adds the collection page
 * schema. The super schemas are kept in order.
 */
export function getJobJsonldDict(input: {
  readonly isDetailPage: boolean;
  readonly baseSchemas: readonly Record<string, unknown>[];
  readonly jobVals: Record<string, unknown> | null;
  readonly hasRecords: boolean;
  readonly collectionVals: Record<string, unknown>;
}): Array<Record<string, unknown>> {
  const schemas = [...input.baseSchemas];
  if (input.isDetailPage) {
    if (input.jobVals) {
      schemas.push(input.jobVals);
    }
  } else if (input.hasRecords) {
    schemas.push(input.collectionVals);
  }
  return schemas;
}
