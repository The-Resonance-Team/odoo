function validatedDatabaseUrl(
  value: string | undefined,
  variable: string,
  pathPattern: RegExp,
): string {
  if (!value) throw new Error(`${variable} is required`);

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Invalid schema test database URL');
  }

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    !pathPattern.test(url.pathname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(`${variable} must be an explicit local test database without URL options`);
  }
  return value;
}

export function testDatabaseUrl(value: string | undefined): string {
  return validatedDatabaseUrl(value, 'SCHEMA_TEST_DATABASE_URL', /^\/odoo_test(?:_[a-z0-9_]+)?$/);
}

export function replayDatabaseUrl(value: string | undefined): string {
  return validatedDatabaseUrl(value, 'SCHEMA_REPLAY_DATABASE_URL', /^\/odoo_test_[a-z0-9_]+$/);
}
