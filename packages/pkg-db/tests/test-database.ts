export function testDatabaseUrl(value: string | undefined): string {
  if (!value) throw new Error('SCHEMA_TEST_DATABASE_URL is required');

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Invalid schema test database URL');
  }

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    !/^\/odoo_test(?:_[a-z0-9_]+)?$/.test(url.pathname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'Schema tests require an explicit local odoo_test database without URL options',
    );
  }
  return value;
}
