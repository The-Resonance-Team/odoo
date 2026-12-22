import { describe, expect, test } from 'bun:test';
import {
  checkCanPost,
  earlierChainedDocumentDomain,
  lastChainedDocumentDomain,
  type CheckCanPostInput,
} from '@odoo/addon-l10n-es-edi-tbai';

// Messages transcribed from odoo-old/addons/l10n_es_edi_tbai/tests/test_edi_tbai_user_errors.py.
const EPIGRAFE_MESSAGE =
  "In order to use Ticketbai Batuz for freelancers, you will need to configure the Epigrafe or Main Activity.  In this version, you need to go in debug mode to Settings > Technical > System Parameters and set the parameter 'l10n_es_edi_tbai.epigrafe'to your epigrafe number. You can find them in https://www.batuz.eus/fitxategiak/batuz/lroe/batuz_lroe_lista_epigrafes_v1_0_3.xlsx";

function input(overrides: Partial<CheckCanPostInput> = {}): CheckCanPostInput {
  return {
    company: {
      hasCertificate: true,
      taxAgency: 'gipuzkoa',
      hasVat: true,
      isFreelancer: false,
      epigrafe: null,
    },
    isCancel: false,
    isSale: true,
    baseLinesHaveTax: [true],
    chainHead: null,
    partnerHasNif: true,
    isSimplified: false,
    taxesWithoutScope: [],
    isRefund: false,
    refundedDoc: null,
    refundedDocInvoiceDate: null,
    refundedName: null,
    hasEarlierChainedDocument: false,
    refundReason: null,
    ...overrides,
  };
}

describe('checkCanPost (l10n_es_edi_tbai_document.py:103-164)', () => {
  test('a configured sale passes', () => {
    expect(checkCanPost(input())).toBeNull();
  });

  test('certificate, agency and company VAT are required in that order', () => {
    expect(checkCanPost(input({ company: { ...input().company, hasCertificate: false } }))).toBe(
      'Please configure the certificate for TicketBAI.',
    );
    expect(checkCanPost(input({ company: { ...input().company, taxAgency: null } }))).toBe(
      'Please specify a tax agency on your company for TicketBAI.',
    );
    expect(checkCanPost(input({ company: { ...input().company, hasVat: false } }))).toBe(
      'Please configure the Tax ID on your company for TicketBAI.',
    );
  });

  test('a Bizkaia freelancer needs the epigrafe', () => {
    const freelancer = input({
      company: { ...input().company, taxAgency: 'bizkaia', isFreelancer: true },
    });
    expect(checkCanPost(freelancer)).toBe(EPIGRAFE_MESSAGE);
    expect(
      checkCanPost({ ...freelancer, company: { ...freelancer.company, epigrafe: '102100' } }),
    ).toBeNull();
  });

  test('every base line needs a tax', () => {
    expect(checkCanPost(input({ baseLinesHaveTax: [true, false] }))).toBe(
      'There should be at least one tax set on each line in order to send to TicketBAI.',
    );
  });

  test('the chain head must be accepted', () => {
    expect(checkCanPost(input({ chainHead: { name: 'INV/01', state: 'to_send' } }))).toBe(
      'TicketBAI: Cannot post invoice while chain head (INV/01) has not been posted',
    );
    expect(checkCanPost(input({ chainHead: { name: 'INV/01', state: 'accepted' } }))).toBeNull();
    expect(
      checkCanPost(
        input({ chainHead: { name: 'INV/01', state: 'to_send' }, isChainHeadSelf: true }),
      ),
    ).toBeNull();
  });

  test('a foreign customer needs a tax scope on every tax', () => {
    expect(
      checkCanPost(input({ partnerHasNif: false, taxesWithoutScope: ['IVA 21%', 'IRPF 15%'] })),
    ).toBe(
      'In case of a foreign customer, you need to configure the tax scope on taxes:\nIVA 21%\nIRPF 15%',
    );
    expect(checkCanPost(input({ partnerHasNif: false, isSimplified: true }))).toBeNull();
    expect(checkCanPost(input({ partnerHasNif: null }))).toBeNull();
  });

  test('a cancellation skips the sale checks', () => {
    expect(checkCanPost(input({ isCancel: true, baseLinesHaveTax: [false] }))).toBeNull();
  });

  test('a reversal needs a posted source document', () => {
    expect(checkCanPost(input({ isRefund: true, refundedDoc: { state: 'to_send' } }))).toBe(
      'TicketBAI: Cannot post a reversal document while the source document has not been posted',
    );
  });

  test('a reversal without a source needs the original number and date', () => {
    expect(checkCanPost(input({ isRefund: true }))).toBe(
      'TicketBAI: For reversal documents without a source invoice in Odoo, you must provide the original invoice number and date',
    );
  });

  test('a reversal dated after an earlier chained document is refused', () => {
    expect(
      checkCanPost(
        input({
          isRefund: true,
          refundedName: 'INV/01',
          refundedDocInvoiceDate: new Date(Date.UTC(2025, 0, 1)),
          hasEarlierChainedDocument: true,
        }),
      ),
    ).toBe(
      'TicketBAI: Cannot post a reversal document while the source document has not been posted',
    );
    expect(
      checkCanPost(
        input({
          isRefund: true,
          refundedName: 'INV/01',
          refundedDocInvoiceDate: new Date(Date.UTC(2025, 0, 1)),
        }),
      ),
    ).toBeNull();
  });

  test('a vendor credit note needs its reason', () => {
    const purchase = input({ isSale: false, isRefund: true });
    expect(checkCanPost(purchase)).toBe('Refund reason must be specified (TicketBAI)');
    expect(checkCanPost({ ...purchase, refundReason: 'R4' })).toBeNull();
  });
});

describe('chain domains', () => {
  test('the last chained document of a company', () => {
    expect(lastChainedDocumentDomain(7)).toEqual({ chainIndex: { notEqual: 0 }, companyId: 7 });
  });

  test('the reversal source search', () => {
    const date = new Date(Date.UTC(2025, 0, 1));
    expect(earlierChainedDocumentDomain({ companyId: 7, date })).toEqual({
      date: { lessThan: date },
      companyId: 7,
      chainIndex: { notEqual: 0 },
    });
  });
});
