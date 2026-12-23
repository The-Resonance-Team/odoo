// The part decryption and storage values of the KSeF batch download, ported
// from Odoo 20's l10n_pl_edi_batch/models/batch_part.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/batch_part.py
//   _decrypt_stream (:38-48)
//   _store_decrypted_file (:50-65)
//
// The HTTP stream and the ir.attachment creation stay with the caller.

import { createDecipheriv } from 'node:crypto';

/**
 * _decrypt_stream (batch_part.py:38-48): AES-CBC with the batch's symmetric
 * key and IV, then PKCS7 unpadding. Odoo streams the bytes; Node's decipher
 * unpads the whole buffer the same way.
 */
export function decryptKsefBatchPart(
  key: Uint8Array,
  iv: Uint8Array,
  encrypted: Uint8Array,
): Uint8Array {
  const decipher = createDecipheriv('aes-256-cbc', key, iv);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return new Uint8Array(decrypted);
}

/** One downloaded part, as the ZIP merge reads it (batch_download.py:454-459). */
export interface DecryptedPart {
  readonly partNumber: number;
  readonly content: Uint8Array | null;
}

/**
 * The merge of the parts in part_number order (batch_download.py:454-459).
 * Odoo would fail writing an empty binary; this port throws instead.
 */
export function mergeDecryptedParts(parts: readonly DecryptedPart[]): Uint8Array {
  const ordered = [...parts].sort((left, right) => left.partNumber - right.partNumber);
  const chunks: Uint8Array[] = [];
  for (const part of ordered) {
    if (!part.content) {
      throw new Error(`KSeF batch part ${part.partNumber} has no decrypted file`);
    }
    chunks.push(part.content);
  }
  const total = chunks.reduce((size, chunk) => size + chunk.length, 0);
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged;
}

/** The attachment name: the part name without its .aes (batch_part.py:56). */
export function partAttachmentName(partName: string): string {
  return partName.endsWith('.aes') ? partName.slice(0, -'.aes'.length) : partName;
}

export interface KsefPartAttachmentInput {
  readonly partName: string;
  readonly partId: number;
  readonly content: Uint8Array;
}

/** _store_decrypted_file's attachment values (batch_part.py:56-63). */
export function ksefPartAttachmentValues(input: KsefPartAttachmentInput): Record<string, unknown> {
  return {
    name: partAttachmentName(input.partName),
    res_model: 'l10n_pl_edi_batch.part',
    res_field: 'decrypted_file',
    res_id: input.partId,
    raw: input.content,
  };
}
