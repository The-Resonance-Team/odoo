// Pure ports of Odoo 20 attachment_indexation decisions.
// Source: odoo-old/addons/attachment_indexation/models/ir_attachment.py

export const INDEXABLE_FILE_TYPES = ['docx', 'pptx', 'xlsx', 'opendoc', 'pdf'] as const;
export type IndexableFileType = (typeof INDEXABLE_FILE_TYPES)[number];

/** _clean_text_content: remove NUL/CR, normalize tabs and whitespace. */
export function cleanTextContent(buf: string | null | undefined): string {
  if (!buf) return '';
  const normalized = buf.replaceAll('\0', '').replace(/\r/g, '').replace(/\t/g, ' ');

  const compact = normalized.replace(/\s{2,}/g, (chunk) => {
    const newlineCount = (chunk.match(/\n/g) ?? []).length;
    if (newlineCount === 0) return ' ';
    return newlineCount > 1 ? '\n\n' : '\n';
  });
  return compact.trim();
}

/** _csv_escape: CSV-quote a cell value when needed. */
export function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (text.includes(',') || text.includes('"') || text.includes('\n') || text.includes('\r')) {
    return '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

export type AttachmentIndexInput = {
  readonly mimetype?: string | null;
  readonly extension?: string | null;
  readonly checksum?: string | null;
};

/** Returns the indexable file type selected by Odoo's _index dispatch, if any. */
export function detectIndexableType(input: AttachmentIndexInput): IndexableFileType | null {
  const ext = (input.extension ?? '').toLowerCase().replace(/^\./, '');
  if ((INDEXABLE_FILE_TYPES as readonly string[]).includes(ext)) return ext as IndexableFileType;
  const mime = (input.mimetype ?? '').toLowerCase();
  if (mime === 'application/pdf') return 'pdf';
  if (mime.includes('wordprocessingml')) return 'docx';
  if (mime.includes('presentationml')) return 'pptx';
  if (mime.includes('spreadsheetml')) return 'xlsx';
  if (mime.includes('opendocument')) return 'opendoc';
  return null;
}

/** Cache key policy used by Odoo: checksum when present, else no cache. */
export function indexCacheKey(input: { readonly checksum?: string | null }): string | null {
  const checksum = input.checksum?.trim();
  return checksum ? checksum : null;
}
