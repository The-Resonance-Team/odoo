/** Fail closed unless a schema URL comes from the owned isolated runner. */

export function testDatabaseUrl(
  value: string | undefined,
  proof: string | undefined = process.env.SCHEMA_TEST_FIXTURE_PROOF,
): string {
  if (!value) throw new Error('SCHEMA_TEST_DATABASE_URL is required');

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Invalid schema test database URL');
  }

  const match = proof ? /^([0-9a-f-]{36}):(\d{1,5})$/.exec(proof) : null;
  if (!match) throw new Error('Schema tests require a runner-issued fixture proof');
  const [, nonce, port] = match;

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    url.hostname !== '127.0.0.1' ||
    url.port !== port ||
    url.username !== 'odoo_test' ||
    url.password !== nonce ||
    url.pathname !== '/odoo_test' ||
    url.search ||
    url.hash
  ) {
    throw new Error('Schema tests require the owned isolated fixture database');
  }
  return value;
}
