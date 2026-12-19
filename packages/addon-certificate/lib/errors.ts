// Errors raised where Odoo raises UserError or ValidationError.
// Source: odoo-old/addons/certificate/models/certificate.py and key.py
// (pinned 67611077d3ee). The kind mirrors the Odoo exception: 'user' for
// UserError, 'validation' for ValidationError.

export type CertificateErrorKind = 'user' | 'validation';

/** An Odoo-style user or validation error carrying its exact message. */
export class CertificateError extends Error {
  readonly kind: CertificateErrorKind;

  constructor(message: string, kind: CertificateErrorKind = 'user') {
    super(message);
    this.name = 'CertificateError';
    this.kind = kind;
  }
}
