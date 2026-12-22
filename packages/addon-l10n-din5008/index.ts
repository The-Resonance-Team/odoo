// Public entry point: pure ports of Odoo 20 l10n_din5008 report behavior
// (paper formats, document layout defaults, address blocks, information
// blocks, titles, footer sections and the position-column setting).
// Implementation lives in lib/ and is private (packages/README.md). ORM
// loading, views, QWeb reports and assets are not ported.

export type { CalendarDate, DateParts } from './lib/calendar-date';
export { daysInMonth, makeCalendarDate, parseCalendarDate } from './lib/calendar-date';

export type {
  Din5008Paperformat,
  PaperformatRef,
  PaperformatSelectionInput,
} from './lib/paper-format';
export {
  BASE_PAPERFORMAT_EURO_XMLID,
  DIN5008_PAPERFORMATS,
  DIN5008_PAPERFORMAT_TYPE_A,
  DIN5008_PAPERFORMAT_TYPE_B,
  isDin5008Paperformat,
  isDin5008PdfLayout,
  matchesDin5008PaperformatName,
  selectPaperformat,
} from './lib/paper-format';

export type { CompanyFooterValues, DocumentInformationDates } from './lib/document-layout';
export {
  defaultCompanyDetails,
  defaultReportFooter,
  documentInformationDates,
} from './lib/document-layout';

export type {
  AddressBlockInput,
  AddressBlockPlan,
  AddressPartner,
  CompanyAddressParts,
} from './lib/address-block';
export { addressBlockPlan, companyAddressLine, snailmailRecipient } from './lib/address-block';

export type {
  DocumentTitleInput,
  InformationBlockRow,
  InformationRow,
  InvoiceInformationInput,
  PreviewInformationInput,
} from './lib/document-information';
export {
  documentTitle,
  formatDdMmYyyy,
  invoiceInformationRows,
  PREVIEW_DOCUMENT_TITLE,
  PREVIEW_INVOICE_SEQUENCE,
  PREVIEW_REFERENCE,
  previewInformationRows,
} from './lib/document-information';

export type {
  BankAccountValues,
  FooterLine,
  ReportFooterInput,
  ReportFooterSections,
} from './lib/report-footer';
export { DEFAULT_VAT_LABEL, HRB_LABEL, reportFooterSections } from './lib/report-footer';

export {
  POSITION_COLUMN_COUNTRY_CODES,
  positionColumnSettingVisible,
  showsPositionColumn,
} from './lib/position-column';
