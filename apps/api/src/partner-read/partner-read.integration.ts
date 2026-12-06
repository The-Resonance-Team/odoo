import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { createPartnerReadHarness, type PartnerReadHarness } from './partner-read.test-support';

/**
 * Partner read behaviour on a real disposable PostgreSQL (see harness).
 * Run explicitly with PARTNER_READ_TEST_ADMIN_URL set:
 *   bun test --check ./src/partner-read/partner-read.integration.ts
 */
let harness: PartnerReadHarness;

beforeAll(async () => {
  harness = await createPartnerReadHarness();
}, 600_000);

afterAll(async () => {
  await harness?.cleanup();
}, 120_000);

describe('PartnerReadService on disposable PostgreSQL', () => {
  test('normalizes a contact: complete/display name, address and commercial entity', async () => {
    const partner = await harness.service.getPartner({
      id: harness.contactAId,
      companyId: harness.companyAId,
    });
    expect(partner).not.toBeNull();
    expect(partner).toMatchObject({
      id: harness.contactAId,
      name: 'Contact A',
      type: 'contact',
      isCompany: false,
      companyId: harness.companyAId,
      parentId: harness.companyPartnerAId,
      commercialPartnerId: harness.companyPartnerAId,
      completeName: 'Company A, Contact A',
      displayName: 'Company A, Contact A',
      address: 'Company A\n1 Main St\nHanoi, HN 100000\nVietnam',
      addressWithoutName: '1 Main St\nHanoi, HN 100000\nVietnam',
      countryCode: 'VN',
    });
  });

  test('an unnamed address partner falls back to its type label', async () => {
    const partner = await harness.service.getPartner({ id: harness.contactNoNameId });
    expect(partner?.completeName).toBe('Company A, Invoice');
    expect(partner?.address).toBe('Company A');
  });

  test('display options reuse the addon context branches', async () => {
    const withEmail = await harness.service.getPartner({
      id: harness.contactAId,
      display: { showEmail: true },
    });
    expect(withEmail?.displayName).toBe('Company A, Contact A <contact@example.com>');
    const formatted = await harness.service.getPartner({
      id: harness.contactAId,
      display: { formattedDisplayName: true },
    });
    expect(formatted?.displayName).toBe('Company A \t --Contact A--');
  });

  test('the requested language resolves the translated country name', async () => {
    const partner = await harness.service.getPartner({
      id: harness.contactAId,
      language: 'vi_VN',
    });
    expect(partner?.address).toBe('Company A\n1 Main St\nHanoi, HN 100000\nViệt Nam');
  });

  test('not found and out-of-company ids read as null, never another company row', async () => {
    expect(await harness.service.getPartner({ id: 999_999_999n })).toBeNull();
    expect(
      await harness.service.getPartner({ id: harness.partnerBId, companyId: harness.companyAId }),
    ).toBeNull();
    expect(
      await harness.service.getPartner({ id: harness.contactAId, companyId: harness.companyBId }),
    ).toBeNull();
    // Shared partners (company_id NULL) stay visible to every company.
    expect(
      await harness.service.getPartner({
        id: harness.sharedPartnerId,
        companyId: harness.companyAId,
      }),
    ).not.toBeNull();
  });

  test('the paged list is company-scoped, active by default and ordered by id', async () => {
    const page = await harness.service.listPartners({ companyId: harness.companyAId, limit: 2 });
    expect(page.total).toBe(5);
    expect(page.items).toHaveLength(2);
    expect(page.limit).toBe(2);
    expect(page.offset).toBe(0);
    const ids = page.items.map((item) => item.id);
    expect(ids).toEqual([...ids].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)));
    const all = await harness.service.listPartners({ companyId: harness.companyAId, limit: 200 });
    const allIds = all.items.map((item) => item.id);
    expect(allIds).toContain(harness.sharedPartnerId);
    expect(allIds).not.toContain(harness.partnerBId);
    expect(allIds).not.toContain(harness.archivedPartnerId);
    const withArchived = await harness.service.listPartners({
      companyId: harness.companyAId,
      activeOnly: false,
      limit: 200,
    });
    expect(withArchived.total).toBe(6);
    expect(withArchived.items.map((item) => item.id)).toContain(harness.archivedPartnerId);
  });

  test('malformed input fails before touching the database', async () => {
    await expect(harness.service.getPartner({ id: 1 as never })).rejects.toMatchObject({
      code: 'invalid_request',
    });
    await expect(harness.service.listPartners({ limit: 0 })).rejects.toMatchObject({
      code: 'invalid_request',
    });
  });
});
