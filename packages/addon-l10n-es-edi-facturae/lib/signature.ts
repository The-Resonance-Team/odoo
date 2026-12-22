// XAdES signature identifiers for the Facturae document.
//
// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py:846-895
// (Odoo 20 @ 67611077d3ee), _l10n_es_facturae_sign_xml. The XML digest, the
// certificate values and the RSA signature stay out of the port; only the
// identifiers derived from the document hash are pure.

import { SIGNATURE_POLICY } from './constants';

/** The XAdES identifiers derived from the document hash. */
export interface SignatureIdentifiers {
  readonly documentId: string;
  readonly signatureId: string;
  readonly keyInfoId: string;
  readonly signaturePropertiesId: string;
  readonly referenceUri: string;
  readonly signaturePolicy: { readonly url: string; readonly description: string };
}

/**
 * The identifier block of _l10n_es_facturae_sign_xml (account_move.py:861-879):
 * every id is derived from `Document-<sha1 hex>`. The hash of the XML, the
 * certificate values and the signature itself are not ported.
 */
export function buildSignatureIdentifiers(sha1Hex: string): SignatureIdentifiers {
  const documentId = `Document-${sha1Hex}`;
  return {
    documentId,
    signatureId: `Signature-${documentId}`,
    keyInfoId: `KeyInfo-${documentId}`,
    signaturePropertiesId: `SignatureProperties-${documentId}`,
    referenceUri: `Reference-${documentId}`,
    signaturePolicy: SIGNATURE_POLICY,
  };
}
