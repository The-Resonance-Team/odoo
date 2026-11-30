/** Explicit, validated connection settings. Credentials never leave this module except in the SQL config. */

export type TargetRole = 'odoo-reference' | 'rewrite';

export interface ParsedTarget {
  readonly role: TargetRole;
  readonly host: string;
  readonly port: number;
  readonly database: string;
  readonly user: string;
  readonly password: string;
  readonly hostKey: string;
  readonly baselineOptIn: boolean;
}

export interface TargetPair {
  readonly reference: ParsedTarget;
  readonly rewrite: ParsedTarget;
}

export interface TargetOptions {
  /** Deprecated: remote targets are not supported; passing true fails closed. */
  readonly allowRemote?: boolean;
  /** Explicit opt-in for the one coordinator-owned rewrite baseline endpoint. */
  readonly allowStableBaseline?: boolean;
}

export class ComparisonConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ComparisonConfigError';
  }
}

export const REFERENCE_ENV = 'ODOO_REFERENCE_DATABASE_URL';
export const REWRITE_ENV = 'REWRITE_DATABASE_URL';

/** Shared or other-worker ports. 55432 is allowed only as the exact opted-in rewrite baseline. */
const RESERVED_PORTS = new Set([5432, 55432, 55439]);

/** Only explicit numeric loopback addresses are supported. DNS is deferred. */
function loopbackKey(host: string): string | null {
  const normalized = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (normalized === '127.0.0.1' || normalized === '::1') return 'loopback';
  return null;
}

/**
 * Single fail-closed validation seam, shared by URL parsing and by the catalog
 * factory. A structurally constructed target gets exactly the same checks;
 * a URL or a `baselineOptIn` field never proves ownership or authorization.
 */
export function validateTarget(
  fields: {
    readonly role: TargetRole;
    readonly host: string;
    readonly port: number;
    readonly database: string;
    readonly user: string;
    readonly password: string;
  },
  options: TargetOptions = {},
): ParsedTarget {
  if (options.allowRemote === true) {
    throw new ComparisonConfigError(
      '--allow-remote is not supported; a future remote target needs a reviewed fail-closed design',
    );
  }
  if (!fields || typeof fields !== 'object') {
    throw new ComparisonConfigError('target settings are required');
  }
  const role = fields.role;
  if (role !== 'odoo-reference' && role !== 'rewrite') {
    throw new ComparisonConfigError('target role must be odoo-reference or rewrite');
  }
  const label = role === 'rewrite' ? REWRITE_ENV : REFERENCE_ENV;

  if (typeof fields.database !== 'string' || !/^[A-Za-z0-9_-]+$/.test(fields.database)) {
    throw new ComparisonConfigError(`${label} must name one explicit database`);
  }
  if (typeof fields.user !== 'string' || !fields.user) {
    throw new ComparisonConfigError(`${label} must name an explicit user`);
  }
  if (typeof fields.password !== 'string' || !fields.password) {
    throw new ComparisonConfigError(`${label} must include an explicit password`);
  }

  const host = typeof fields.host === 'string' ? fields.host : '';
  const hostKey = loopbackKey(host);
  if (hostKey === null) {
    throw new ComparisonConfigError(
      `${label} requires an explicit numeric loopback address; DNS hostnames are not supported`,
    );
  }
  const port = fields.port;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ComparisonConfigError(`${label} has an invalid port`);
  }

  let baselineOptIn = false;
  if (RESERVED_PORTS.has(port)) {
    const baseline =
      host === '127.0.0.1' && port === 55432 && fields.database === 'odoo_rewrite_stable';
    if (baseline && role !== 'rewrite') {
      throw new ComparisonConfigError(
        `${label} cannot use the rewrite baseline as a reference target`,
      );
    }
    if (baseline && options.allowStableBaseline === true) {
      baselineOptIn = true;
    } else if (baseline) {
      throw new ComparisonConfigError(
        `${label} targets the rewrite baseline without explicit opt-in`,
      );
    } else {
      throw new ComparisonConfigError(`${label} targets a reserved local PostgreSQL instance`);
    }
  }

  return {
    role,
    host,
    port,
    database: fields.database,
    user: fields.user,
    password: fields.password,
    hostKey,
    baselineOptIn,
  };
}

function parseOne(
  role: TargetRole,
  envName: string,
  value: string | undefined,
  options: TargetOptions,
): ParsedTarget {
  if (!value || value.trim() === '') {
    throw new ComparisonConfigError(`${envName} is required`);
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ComparisonConfigError(`${envName} is not a valid PostgreSQL URL`);
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.search || url.hash) {
    throw new ComparisonConfigError(`${envName} must be a plain PostgreSQL URL without options`);
  }

  let database = '';
  try {
    database = decodeURIComponent(url.pathname.slice(1));
  } catch {
    throw new ComparisonConfigError(`${envName} must name one explicit database`);
  }
  let user = '';
  try {
    user = decodeURIComponent(url.username);
  } catch {
    throw new ComparisonConfigError(`${envName} has an invalid user`);
  }
  let password = '';
  try {
    password = decodeURIComponent(url.password);
  } catch {
    throw new ComparisonConfigError(`${envName} has an invalid password encoding`);
  }

  const port = url.port === '' ? 5432 : Number(url.port);
  return validateTarget({ role, host: url.hostname, port, database, user, password }, options);
}

/** Accept two separate, explicit URLs. Never infer a target from PG* environment variables. */
export function parseTargets(
  input: {
    readonly reference: string | undefined;
    readonly rewrite: string | undefined;
  },
  options: TargetOptions = {},
): TargetPair {
  const reference = parseOne('odoo-reference', REFERENCE_ENV, input.reference, options);
  const rewrite = parseOne('rewrite', REWRITE_ENV, input.rewrite, options);
  const identity = (target: ParsedTarget): string =>
    `${target.hostKey}:${target.port}/${target.database}`;
  if (identity(reference) === identity(rewrite)) {
    throw new ComparisonConfigError('reference and rewrite resolve to the same database');
  }
  return { reference, rewrite };
}

export function targetsFromEnv(
  env: Record<string, string | undefined> = process.env,
  options: TargetOptions = {},
): TargetPair {
  return parseTargets({ reference: env[REFERENCE_ENV], rewrite: env[REWRITE_ENV] }, options);
}

/** Safe-to-log endpoint identity: no user, password, URL or query string. */
export function describeTarget(target: ParsedTarget): {
  role: TargetRole;
  host: string;
  port: number;
  database: string;
} {
  return {
    role: target.role,
    host: target.host,
    port: target.port,
    database: target.database,
  };
}

/** Remove known credential values from text before it is printed or stored. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  return secrets
    .filter((secret) => secret.length > 0)
    .reduce((result, secret) => result.split(secret).join('<REDACTED>'), text);
}
