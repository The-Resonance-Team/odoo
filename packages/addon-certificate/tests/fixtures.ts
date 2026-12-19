// Fixture access for the addon-certificate tests. The certificates were
// generated once with OpenSSL and are committed, so expected values are
// stable; the encrypted key and the PKCS12 archive are Odoo's own test data
// (odoo-old/addons/certificate/tests/data).

import { readFileSync } from 'node:fs';

const FIXTURE_DIRECTORY = new URL('./fixtures/', import.meta.url);

/** Raw fixture bytes. */
export function fixture(name: string): Buffer {
  return readFileSync(new URL(name, FIXTURE_DIRECTORY));
}

/** Fixture as UTF-8 text (PEM files and keys). */
export function fixtureText(name: string): string {
  return fixture(name).toString('utf8');
}

/** Lowercase hex of bytes, for fingerprint and key-identifier comparisons. */
export function hex(value: Uint8Array): string {
  return Buffer.from(value).toString('hex');
}

/** UTF-8 text of bytes. */
export function text(value: Uint8Array): string {
  return Buffer.from(value).toString('utf8');
}
