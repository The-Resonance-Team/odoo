// Shared plain-value inputs for the payload tests. Values mirror
// l10n_es_edi_verifactu/tests/common.py: the Spanish company A39200019 and its two partners.
import type {
  DocumentDict,
  PartnerIdValues,
  RecordIdentifier,
  RenderValsInput,
  TaxDetail,
  TaxDetails,
  TaxGroupingKey,
} from '../index';
import { batchDict, extractRecordIdentifiers, renderVals } from '../index';

export const COMPANY: PartnerIdValues = { NombreRazon: 'company_1_data', NIF: 'A39200019' };
export const PARTNER_B: PartnerIdValues = { NombreRazon: 'partner_b', NIF: 'F35999705' };
export const PARTNER_A: PartnerIdValues = {
  NombreRazon: 'partner_a',
  IDOtro: { IDType: '02', ID: 'BE0477472701' },
};
export const SIMPLIFIED_PARTNER: PartnerIdValues = { NombreRazon: 'partner_simplified' };

export const SYSTEM = {
  spanishCompaniesOnDbCount: 2, // two Spanish companies in common.py: IndicadorMultiplesOT S
  version: '17.0+e', // common.py mocks release.version
  databaseIdentifier: '7244834601315494189', // common.py mocks _get_db_identifier
};

/** Frozen `fields.Datetime.now(Europe/Madrid).isoformat()` of the tests (freeze_time 2024-12-05). */
export const GENERATION_TIME = '2024-12-05T01:00:00+01:00';

export function taxKey(overrides: Partial<TaxGroupingKey> = {}): TaxGroupingKey {
  return {
    amount: 21,
    recargoTaxes: [],
    l10nEsType: 'sujeto',
    l10nEsApplicability: '01',
    claveRegimen: '01',
    ...overrides,
  };
}

export function detail(key: TaxGroupingKey, baseAmount: number, taxAmount: number): TaxDetail {
  return { key, baseAmount, taxAmount };
}

export function taxDetails(details: TaxDetail[], detailsPerRecord?: TaxDetail[][]): TaxDetails {
  // Odoo's totals pass aggregates per base line: a line's base is counted once, even when a
  // recargo tax shares it. In the flat detail list the recargo entries are the duplicates.
  return {
    baseAmount: details
      .filter((entry) => entry.key.l10nEsType !== 'recargo')
      .reduce((sum, entry) => sum + entry.baseAmount, 0),
    taxAmount: details.reduce((sum, entry) => sum + entry.taxAmount, 0),
    details,
    detailsPerRecord: detailsPerRecord ?? details.map((entry) => [entry]),
  };
}

const SIMPLE_TAX = taxDetails([detail(taxKey(), 100, 21)]);

/** A posted customer invoice with a single 21% line unless overridden. */
export function invoiceInput(overrides: Partial<RenderValsInput> = {}): RenderValsInput {
  return {
    cancellation: false,
    name: 'INV/2019/00001',
    invoiceDate: '2019-01-30',
    deliveryDate: null,
    description: null,
    partner: PARTNER_B,
    recordPartner: PARTNER_B,
    company: COMPANY,
    isSimplified: false,
    isSelfBilling: false,
    invoiceType: 'F1',
    moveType: 'invoice',
    refundedDocument: null,
    substitutedDocument: null,
    verifactuState: null,
    rejectedBefore: false,
    sign: 1,
    l10nEsApplicability: '01',
    taxDetails: SIMPLE_TAX,
    system: SYSTEM,
    ...overrides,
  };
}

/** Renders one record and wraps it in the batch the Odoo tests compare with tests/files/*.json. */
export function renderBatch(
  input: RenderValsInput,
  previousRecordIdentifier: RecordIdentifier | null = null,
): ReturnType<typeof batchDict> {
  const rendered = renderVals(input, { generationTime: GENERATION_TIME, previousRecordIdentifier });
  return batchDict({
    documentDictList: [{ [rendered.recordType]: rendered[rendered.recordType] }],
    companyValues: COMPANY,
  });
}

/** The record identifier of a document dict (what `_get_last(...)._get_record_identifier()` gives). */
export function identifierOf(documentDict: DocumentDict): RecordIdentifier {
  return extractRecordIdentifiers(documentDict);
}
