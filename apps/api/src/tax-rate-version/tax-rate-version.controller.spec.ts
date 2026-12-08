import { describe, expect, test } from 'bun:test';

import { TaxRateVersionController } from './tax-rate-version.controller';
import { TaxRateVersionSplitError } from './tax-rate-version.errors';
import { TaxRateVersionSplitService } from './tax-rate-version-split.service';

import type { TaxRateVersionSplitPreviewDto } from './dto/preview-tax-rate-version-split.dto';
import type {
  TaxRateVersionSplitPreview,
  TaxRateVersionSplitPreviewRequest,
  TaxRateVersionSplitResult,
} from './tax-rate-version.types';

const PREVIEW: TaxRateVersionSplitPreview = {
  taxId: 9101n,
  companyId: 9101n,
  original: {
    versionId: 77n,
    amountType: 'percent',
    amountDecimal: '10',
    effectiveFrom: null,
    effectiveTo: null,
  },
  segments: [
    { amountType: 'percent', amountDecimal: '10', effectiveFrom: null, effectiveTo: '2026-06-30' },
    {
      amountType: 'percent',
      amountDecimal: '8',
      effectiveFrom: '2026-07-01',
      effectiveTo: '2026-12-31',
    },
    { amountType: 'percent', amountDecimal: '10', effectiveFrom: '2027-01-01', effectiveTo: null },
  ],
};

const RESULT: TaxRateVersionSplitResult = {
  taxId: 9101n,
  companyId: 9101n,
  segments: [
    { ...PREVIEW.segments[0], versionId: 77n },
    { ...PREVIEW.segments[1], versionId: 78n },
    { ...PREVIEW.segments[2], versionId: 79n },
  ],
};

const PREVIEW_DTO = {
  taxId: '9101',
  companyId: '9101',
  proposed: {
    amountDecimal: '8',
    amountType: 'percent' as const,
    effectiveFrom: '2026-07-01',
    effectiveTo: '2026-12-31',
  },
};

const PREVIEW_RESPONSE_DTO: TaxRateVersionSplitPreviewDto = {
  taxId: '9101',
  companyId: '9101',
  original: {
    versionId: '77',
    amountType: 'percent' as const,
    amountDecimal: '10',
    effectiveFrom: null,
    effectiveTo: null,
  },
  segments: [
    {
      amountType: 'percent' as const,
      amountDecimal: '10',
      effectiveFrom: null,
      effectiveTo: '2026-06-30',
    },
    {
      amountType: 'percent' as const,
      amountDecimal: '8',
      effectiveFrom: '2026-07-01',
      effectiveTo: '2026-12-31',
    },
    {
      amountType: 'percent' as const,
      amountDecimal: '10',
      effectiveFrom: '2027-01-01',
      effectiveTo: null,
    },
  ],
};

function controllerWithStub(options: { previewError?: Error } = {}) {
  const calls: {
    preview?: TaxRateVersionSplitPreviewRequest;
    confirm?: { preview: TaxRateVersionSplitPreview; confirmation: unknown };
  } = {};
  const service = {
    previewTaxRateVersionSplit: async (request: TaxRateVersionSplitPreviewRequest) => {
      calls.preview = request;
      if (options.previewError) throw options.previewError;
      return PREVIEW;
    },
    confirmTaxRateVersionSplit: async (
      preview: TaxRateVersionSplitPreview,
      confirmation: unknown,
    ) => {
      calls.confirm = { preview, confirmation };
      return RESULT;
    },
  };
  return {
    calls,
    controller: new TaxRateVersionController(service as unknown as TaxRateVersionSplitService),
  };
}

describe('TaxRateVersionController', () => {
  test('preview converts decimal ids to bigint and the result back to decimal strings', async () => {
    const { calls, controller } = controllerWithStub();
    const response = await controller.preview(PREVIEW_DTO);

    expect(calls.preview).toEqual({
      taxId: 9101n,
      companyId: 9101n,
      proposed: {
        amountDecimal: '8',
        amountType: 'percent',
        effectiveFrom: '2026-07-01',
        effectiveTo: '2026-12-31',
      },
    });
    expect(response).toEqual(PREVIEW_RESPONSE_DTO);
  });

  test('confirm converts the echoed preview to the domain and maps the applied result', async () => {
    const { calls, controller } = controllerWithStub();
    const response = await controller.confirm({
      preview: PREVIEW_RESPONSE_DTO,
      confirmation: { confirmed: true },
    });

    expect(calls.confirm).toEqual({ preview: PREVIEW, confirmation: { confirmed: true } });
    expect(response).toEqual({
      taxId: '9101',
      companyId: '9101',
      segments: [
        { ...PREVIEW_RESPONSE_DTO.segments[0], versionId: '77' },
        { ...PREVIEW_RESPONSE_DTO.segments[1], versionId: '78' },
        { ...PREVIEW_RESPONSE_DTO.segments[2], versionId: '79' },
      ],
    });
  });

  test('a domain error from the service is not swallowed by the controller', async () => {
    const error = new TaxRateVersionSplitError('tax_not_found', 'tax 9999 was not found');
    const { controller } = controllerWithStub({ previewError: error });
    await expect(controller.preview(PREVIEW_DTO)).rejects.toBe(error);
  });
});
