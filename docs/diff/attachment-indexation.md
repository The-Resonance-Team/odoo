# Attachment indexation

## Scope

Odoo 20 `attachment_indexation` (pinned ref `67611077d3ee`) extends `ir.attachment` to extract indexable text from PDF, DOCX, PPTX, XLSX and OpenDocument files.

## Ported (behavior)

- Indexable file type set (`docx`, `pptx`, `xlsx`, `opendoc`, `pdf`).
- `_clean_text_content` decision: NUL/CR removal, tab normalization, whitespace compaction preserving at most one blank line.
- `_csv_escape` decision for spreadsheet row cell serialization.
- Indexable-type detection contract (extension/mimetype) and checksum cache-key policy.

## Unported / unknown

- Actual binary parsing/extraction for PDF (pdfminer), XLSX (openpyxl), DOCX/PPTX/ODF (zip/XML) and Odoo `ir.attachment`/`mimetype`/binary-open integration.
- LRU cache wiring in Odoo model context and `copy()` cache preservation side effects.
- Runtime parity against real files beyond the pure helper decisions is **unknown** (no differential run in this package).
