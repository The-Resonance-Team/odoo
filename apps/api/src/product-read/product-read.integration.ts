import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { createProductReadHarness, type ProductReadHarness } from './product-read.test-support';

/**
 * Product read behaviour on a real disposable PostgreSQL (see harness).
 * Run explicitly with PRODUCT_READ_TEST_ADMIN_URL set:
 *   bun test --check ./src/product-read/product-read.integration.ts
 */
let harness: ProductReadHarness;

beforeAll(async () => {
  harness = await createProductReadHarness();
}, 600_000);

afterAll(async () => {
  await harness?.cleanup();
}, 120_000);

describe('ProductReadService on disposable PostgreSQL', () => {
  test('normalizes core fields and computes volume/weight/variants from active variants', async () => {
    const product = await harness.service.getProductTemplate({
      id: harness.templateAId,
      companyId: harness.companyAId,
    });
    expect(product).toMatchObject({
      id: harness.templateAId,
      name: 'Widget',
      type: 'consu',
      companyId: harness.companyAId,
      active: true,
      listPrice: '10.5',
      mainUomId: harness.mainUomId,
      variantCount: 2,
      defaultVariantId: harness.templateAFirstVariantId,
      volume: 2.5,
      weight: 1.2,
    });
  });

  test('the uom feature flag selects the main unit only or the packaging union', async () => {
    const single = await harness.service.getProductTemplate({ id: harness.templateAId });
    expect(single?.availableUomIds).toEqual([harness.mainUomId]);
    expect(single?.hasMultipleUoms).toBe(false);
    const multi = await harness.service.getProductTemplate({
      id: harness.templateAId,
      multiUomEnabled: true,
    });
    expect(multi?.availableUomIds).toEqual([harness.mainUomId, harness.packagingUomId]);
    expect(multi?.hasMultipleUoms).toBe(true);
  });

  test('with no active variant the addon retries the archived ones', async () => {
    const product = await harness.service.getProductTemplate({ id: harness.templateA2Id });
    expect(product?.variantCount).toBe(0);
    expect(product?.defaultVariantId).toBeNull();
    expect(product?.volume).toBe(4);
    expect(product?.weight).toBe(3);
  });

  test('the translated name follows the requested language', async () => {
    const product = await harness.service.getProductTemplate({
      id: harness.templateAId,
      language: 'vi_VN',
    });
    expect(product?.name).toBe('Vật phẩm');
  });

  test('not found and out-of-company ids read as null, never another company row', async () => {
    expect(await harness.service.getProductTemplate({ id: 999_999_999n })).toBeNull();
    expect(
      await harness.service.getProductTemplate({
        id: harness.templateBId,
        companyId: harness.companyAId,
      }),
    ).toBeNull();
    expect(
      await harness.service.getProductTemplate({
        id: harness.templateAId,
        companyId: harness.companyBId,
      }),
    ).toBeNull();
    expect(
      await harness.service.getProductTemplate({
        id: harness.sharedTemplateId,
        companyId: harness.companyAId,
      }),
    ).not.toBeNull();
  });

  test('the paged list is company-scoped, active by default and ordered by id', async () => {
    const page = await harness.service.listProductTemplates({
      companyId: harness.companyAId,
      limit: 2,
    });
    // Company A's two templates plus the shared one; Company B and archived are out.
    expect(page.total).toBe(3);
    expect(page.items).toHaveLength(2);
    const ids = page.items.map((item) => item.id);
    expect(ids).toEqual([...ids].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)));
    const all = await harness.service.listProductTemplates({
      companyId: harness.companyAId,
      limit: 200,
    });
    const allIds = all.items.map((item) => item.id);
    expect(allIds).toContain(harness.sharedTemplateId);
    expect(allIds).not.toContain(harness.templateBId);
    expect(allIds).not.toContain(harness.archivedTemplateId);
    const withArchived = await harness.service.listProductTemplates({
      companyId: harness.companyAId,
      activeOnly: false,
      limit: 200,
    });
    expect(withArchived.total).toBe(4);
  });

  test('malformed input fails before touching the database', async () => {
    await expect(harness.service.getProductTemplate({ id: 1 as never })).rejects.toMatchObject({
      code: 'invalid_request',
    });
    await expect(harness.service.listProductTemplates({ offset: -1 })).rejects.toMatchObject({
      code: 'invalid_request',
    });
  });
});
