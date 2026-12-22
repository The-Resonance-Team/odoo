// Pure port of the SInvoice ZIP XML extraction of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/sinvoice_service.py
//   SInvoiceService.extract_xml_from_zip :256-303
//   SINVOICE_MAX_FILE_SIZE              :16
// (Odoo 20 @ 67611077d3ee).
// Odoo uses Python's zipfile over io.BytesIO; the rewrite reads the same ZIP
// container directly (stored and deflated entries) and never touches disk.

import { inflateRawSync } from 'node:zlib';

/** sinvoice_service.py:16: 50 MB, generous for invoice ZIP/XML files. */
export const SINVOICE_MAX_FILE_SIZE = 50 * 1024 * 1024;

export interface SinvoiceXmlFile {
  readonly name: string;
  readonly mimetype: 'application/xml';
  readonly raw: Uint8Array;
}

export interface XmlFromZipResult {
  readonly file: SinvoiceXmlFile | null;
  readonly error: string | null;
}

interface ZipEntry {
  readonly name: string;
  readonly method: number;
  readonly compressedSize: number;
  readonly uncompressedSize: number;
  readonly localOffset: number;
}

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

function u16(bytes: Uint8Array, offset: number): number {
  return bytes[offset]! | (bytes[offset + 1]! << 8);
}

function u32(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset]! |
      (bytes[offset + 1]! << 8) |
      (bytes[offset + 2]! << 16) |
      (bytes[offset + 3]! << 24)) >>>
    0
  );
}

/** The central directory of a ZIP archive, or null when it is not a ZIP. */
function readZipEntries(bytes: Uint8Array): ZipEntry[] | null {
  let eocd = -1;
  const earliest = Math.max(0, bytes.length - 22 - 0xffff);
  for (let offset = bytes.length - 22; offset >= earliest; offset -= 1) {
    if (u32(bytes, offset) === EOCD_SIGNATURE) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) {
    return null;
  }
  const count = u16(bytes, eocd + 10);
  let offset = u32(bytes, eocd + 16);
  const entries: ZipEntry[] = [];
  for (let index = 0; index < count; index += 1) {
    if (offset + 46 > bytes.length || u32(bytes, offset) !== CENTRAL_SIGNATURE) {
      return null;
    }
    const method = u16(bytes, offset + 10);
    const compressedSize = u32(bytes, offset + 20);
    const uncompressedSize = u32(bytes, offset + 24);
    const nameLength = u16(bytes, offset + 28);
    const extraLength = u16(bytes, offset + 30);
    const commentLength = u16(bytes, offset + 32);
    const localOffset = u32(bytes, offset + 42);
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    entries.push({ name, method, compressedSize, uncompressedSize, localOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

/** Reads one entry's bytes, honouring the local header's variable lengths. */
function readZipEntry(bytes: Uint8Array, entry: ZipEntry): Uint8Array {
  const local = entry.localOffset;
  if (u32(bytes, local) !== LOCAL_SIGNATURE) {
    throw new Error('invalid local file header');
  }
  const nameLength = u16(bytes, local + 26);
  const extraLength = u16(bytes, local + 28);
  const start = local + 30 + nameLength + extraLength;
  const data = bytes.subarray(start, start + entry.compressedSize);
  if (entry.method === 0) {
    return data;
  }
  if (entry.method === 8) {
    return new Uint8Array(inflateRawSync(data));
  }
  throw new Error(`unsupported compression method ${entry.method}`);
}

/**
 * SInvoiceService.extract_xml_from_zip (sinvoice_service.py:256-303): find the
 * first XML in the outer ZIP, otherwise descend one level into the first nested
 * ZIP and find its first XML. Size limits and error messages match Odoo; the
 * generic failure message keeps Odoo's prefix and carries the reader's reason.
 */
export function extractXmlFromZip(zipBytes: Uint8Array): XmlFromZipResult {
  if (!readZipEntries(zipBytes)) {
    return {
      file: null,
      error: 'The file received from SInvoice is not a valid ZIP archive. Please try again later.',
    };
  }
  try {
    const outer = readZipEntries(zipBytes)!;
    for (const entry of outer) {
      if (entry.name.endsWith('.xml')) {
        if (entry.uncompressedSize > SINVOICE_MAX_FILE_SIZE) {
          return { file: null, error: 'SInvoice ZIP entry exceeds maximum allowed file size.' };
        }
        return {
          file: {
            name: entry.name,
            mimetype: 'application/xml',
            raw: readZipEntry(zipBytes, entry),
          },
          error: null,
        };
      }
    }
    for (const entry of outer) {
      if (entry.name.endsWith('.zip')) {
        if (entry.uncompressedSize > SINVOICE_MAX_FILE_SIZE) {
          return { file: null, error: 'SInvoice ZIP entry exceeds maximum allowed file size.' };
        }
        const innerBytes = readZipEntry(zipBytes, entry);
        const inner = readZipEntries(innerBytes);
        if (!inner) {
          throw new Error('File is not a zip file');
        }
        for (const innerEntry of inner) {
          if (innerEntry.name.endsWith('.xml')) {
            if (innerEntry.uncompressedSize > SINVOICE_MAX_FILE_SIZE) {
              return { file: null, error: 'SInvoice ZIP entry exceeds maximum allowed file size.' };
            }
            return {
              file: {
                name: innerEntry.name,
                mimetype: 'application/xml',
                raw: readZipEntry(innerBytes, innerEntry),
              },
              error: null,
            };
          }
        }
        return { file: null, error: 'No XML file found in the SInvoice ZIP response.' };
      }
    }
    return { file: null, error: 'No XML file found in the SInvoice ZIP response.' };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { file: null, error: `Failed to extract XML from SInvoice ZIP: ${reason}` };
  }
}
