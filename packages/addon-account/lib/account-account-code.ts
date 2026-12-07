// Pure port of Odoo 20 account.account code, placeholder and parent-path
// behavior. Recordsets, ORM context and cache stay in the caller.
//
// Source: odoo-old/addons/account/models/account_account.py.

/** `code_store` is a JSON object keyed by company root id (pkg-db stores it as Json). */
export type AccountCodeStore = Readonly<Record<string, string | null>>;

export interface AccountCodeValues {
  readonly codeStore: AccountCodeStore | null;
  /** The active company's root id (`self.env.company.root_id`). */
  readonly companyRootId: bigint;
}

/**
 * `_compute_code`: the displayed code is the code stored for the active
 * company's root. Source: account_account.py:316-320.
 */
export function computeAccountCode(input: AccountCodeValues): string | null {
  return input.codeStore?.[String(input.companyRootId)] ?? null;
}

export interface InverseAccountCodeInput {
  readonly codeStore: AccountCodeStore | null;
  readonly companyRootId: bigint;
  readonly code: string | null;
}

/**
 * `_inverse_code`: writing `code` stores it under the root company's key.
 * Source: account_account.py:325-336. Odoo then invalidates every company's
 * code and recomputes the active one; the port returns the updated store, and
 * `computeAccountCode` reads the recomputed value back.
 */
export function inverseAccountCode(input: InverseAccountCodeInput): Record<string, string | null> {
  return { ...(input.codeStore ?? {}), [String(input.companyRootId)]: input.code };
}

export interface PlaceholderCompanyValues {
  readonly id: bigint;
  readonly name: string;
  /** The account code in that company (`record.with_company(company).code`). */
  readonly code: string | null;
}

export interface PlaceholderCodeValues {
  readonly code: string | null;
  /** `record.company_ids`. */
  readonly companyIds: readonly bigint[];
  /** `user._get_company_ids()`. */
  readonly authorizedCompanyIds: readonly bigint[];
  readonly companies: readonly PlaceholderCompanyValues[];
}

/**
 * `_compute_placeholder_code`: the code itself, or else `{code} ({company})`
 * for the first authorized company of the account, sorted by id.
 * Source: account_account.py:339-348.
 */
export function computePlaceholderCode(input: PlaceholderCodeValues): string | null {
  if (input.code) {
    return input.code;
  }
  const authorized = new Set(input.authorizedCompanyIds);
  const accountCompanies = new Set(input.companyIds);
  const first = input.companies
    .filter((company) => accountCompanies.has(company.id) && authorized.has(company.id))
    .sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0))[0];
  if (first == null || !first.code) {
    return null;
  }
  return `${first.code} (${first.name})`;
}

/**
 * `_compute_parent_ids`: `parent_path` ("1/2/3/") split into ancestor ids.
 * Source: account_account.py:407-410. Odoo's Char is never null for a stored
 * record; a null path is treated as no ancestors.
 */
export function computeParentIds(parentPath: string | null): bigint[] {
  if (!parentPath) {
    return [];
  }
  return parentPath
    .split('/')
    .filter((part) => part !== '')
    .map((part) => BigInt(part));
}
