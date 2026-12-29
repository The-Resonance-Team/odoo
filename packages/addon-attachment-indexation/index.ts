// Public entry point: pure ports of Odoo 20 attachment_indexation decisions.
// Binary extraction/parsing (pdfminer/openpyxl/xml/zip) and ir.attachment ORM
// integration are runtime-coupled and marked in docs/diff/attachment-indexation.md.

export type { AttachmentIndexInput, IndexableFileType } from './lib/indexation';
export {
  INDEXABLE_FILE_TYPES,
  cleanTextContent,
  csvEscape,
  detectIndexableType,
  indexCacheKey,
} from './lib/indexation';
