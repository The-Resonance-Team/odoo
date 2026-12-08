import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { AuthorizationModule } from '@nestjs/authorization';
import { NodeAdapter } from '@nestjs/platform-node';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';

import { TaxRateVersionModule } from '../../src/tax-rate-version/tax-rate-version.module';
import { TaxRateVersionSplitError } from '../../src/tax-rate-version/tax-rate-version.errors';
import { TaxRateVersionSplitService } from '../../src/tax-rate-version/tax-rate-version-split.service';

import type { INestApplication } from '@nestjs/common';
import type { Principal } from '@odoo/pkg-access';
import type {
  TaxRateVersionSplitPreview,
  TaxRateVersionSplitResult,
} from '../../src/tax-rate-version/tax-rate-version.types';

/**
 * HTTP end-to-end: the real controller, DTOs, ValidationPipe, exception
 * filter and @Can authorization guard over the real policy and pkg-access,
 * with only the database-backed split service stubbed. Proves an authorized
 * request, denied requests (missing capability, company outside scope) and
 * the Swagger document. No database is needed.
 */
const COMPANY = 9101n;
const OTHER_COMPANY = 9102n;

const PREVIEW: TaxRateVersionSplitPreview = {
  taxId: COMPANY,
  companyId: COMPANY,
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
  taxId: COMPANY,
  companyId: COMPANY,
  segments: [
    { ...PREVIEW.segments[0], versionId: 77n },
    { ...PREVIEW.segments[1], versionId: 78n },
    { ...PREVIEW.segments[2], versionId: 79n },
  ],
};

const PREVIEW_BODY = {
  taxId: '9101',
  companyId: '9101',
  proposed: {
    amountDecimal: '8',
    amountType: 'percent',
    effectiveFrom: '2026-07-01',
    effectiveTo: '2026-12-31',
  },
};

const PREVIEW_RESPONSE = {
  taxId: '9101',
  companyId: '9101',
  original: {
    versionId: '77',
    amountType: 'percent',
    amountDecimal: '10',
    effectiveFrom: null,
    effectiveTo: null,
  },
  segments: [
    {
      amountType: 'percent',
      amountDecimal: '10',
      effectiveFrom: null,
      effectiveTo: '2026-06-30',
    },
    {
      amountType: 'percent',
      amountDecimal: '8',
      effectiveFrom: '2026-07-01',
      effectiveTo: '2026-12-31',
    },
    {
      amountType: 'percent',
      amountDecimal: '10',
      effectiveFrom: '2027-01-01',
      effectiveTo: null,
    },
  ],
};

const AUTHORIZED: Principal = {
  userId: 42n,
  companyIds: [COMPANY],
  capabilities: ['accounting.manageSettings'],
};

let currentUser: Principal | null = AUTHORIZED;
let previewError: Error | undefined;
let calls = 0;

const serviceStub = {
  previewTaxRateVersionSplit: async () => {
    calls += 1;
    if (previewError) throw previewError;
    return PREVIEW;
  },
  confirmTaxRateVersionSplit: async () => {
    calls += 1;
    return RESULT;
  },
};

let app: INestApplication;
let baseUrl: string;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [TaxRateVersionModule, AuthorizationModule.forRoot({ getUser: () => currentUser })],
  })
    .overrideProvider(TaxRateVersionSplitService)
    .useValue(serviceStub)
    .compile();
  app = moduleRef.createNestApplication(new NodeAdapter());
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
});

afterAll(async () => {
  await app?.close();
});

beforeEach(() => {
  currentUser = AUTHORIZED;
  previewError = undefined;
  calls = 0;
});

async function post(path: string, body: unknown): Promise<{ status: number; body: unknown }> {
  const response = await fetch(`${baseUrl}/tax-rate-version/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

describe('tax-rate-version HTTP routes', () => {
  test('an authorized preview reaches the service and returns decimal-string ids', async () => {
    const response = await post('split/preview', PREVIEW_BODY);
    expect(response.status).toBe(200);
    expect(response.body).toEqual(PREVIEW_RESPONSE);
    expect(calls).toBe(1);
  });

  test('an authorized confirm applies the echoed preview and returns persisted ids', async () => {
    const response = await post('split/confirm', {
      preview: PREVIEW_RESPONSE,
      confirmation: { confirmed: true },
    });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      taxId: '9101',
      companyId: '9101',
      segments: [
        { ...PREVIEW_RESPONSE.segments[0], versionId: '77' },
        { ...PREVIEW_RESPONSE.segments[1], versionId: '78' },
        { ...PREVIEW_RESPONSE.segments[2], versionId: '79' },
      ],
    });
    expect(calls).toBe(1);
  });

  test('a principal without the capability is denied before the service', async () => {
    currentUser = { ...AUTHORIZED, capabilities: [] };
    const response = await post('split/preview', PREVIEW_BODY);
    expect(response.status).toBe(403);
    expect(calls).toBe(0);
  });

  test('a company outside the principal scope is denied before the service', async () => {
    currentUser = { ...AUTHORIZED, companyIds: [OTHER_COMPANY] };
    const response = await post('split/preview', PREVIEW_BODY);
    expect(response.status).toBe(403);
    expect(calls).toBe(0);
  });

  test('confirm is denied too when the capability is missing', async () => {
    currentUser = { ...AUTHORIZED, capabilities: [] };
    const response = await post('split/confirm', {
      preview: PREVIEW_RESPONSE,
      confirmation: { confirmed: true },
    });
    expect(response.status).toBe(403);
    expect(calls).toBe(0);
  });

  test('the validation pipe rejects a malformed DTO before the service', async () => {
    const response = await post('split/preview', { ...PREVIEW_BODY, taxId: '0' });
    expect(response.status).toBe(400);
    expect(calls).toBe(0);
  });

  test('a domain error is mapped to its HTTP status by the exception filter', async () => {
    previewError = new TaxRateVersionSplitError('tax_not_found', 'tax 9101 was not found');
    const response = await post('split/preview', PREVIEW_BODY);
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ code: 'tax_not_found', statusCode: 404 });
  });

  test('the Swagger document lists both routes', () => {
    const document = SwaggerModule.createDocument(app, new DocumentBuilder().build());
    expect(Object.keys(document.paths).sort()).toEqual([
      '/tax-rate-version/split/confirm',
      '/tax-rate-version/split/preview',
    ]);
    expect(document.paths['/tax-rate-version/split/preview']?.post?.tags).toEqual([
      'tax-rate-version',
    ]);
  });
});
