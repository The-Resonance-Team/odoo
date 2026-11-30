import { expect, test } from 'bun:test';
import { seedBase } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

test('populate invariants and uniqueness hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(
      `INSERT INTO "PopulateBlueprint" (id, name, definition_json) OVERRIDING SYSTEM VALUE VALUES (1, 'b', '{}')`,
    );
    await client.query(
      `INSERT INTO "PopulateSession" (id, blueprint_id) OVERRIDING SYSTEM VALUE VALUES (1, 1)`,
    );
    const job = (extra: string) =>
      `INSERT INTO "PopulateJob" (blueprint_id, session_id, model_name, operation, record_count, ref, ${extra})`;
    expect(
      await sqlState(
        client,
        `${job('parent_id')} VALUES (1, 1, 'res.partner', 'create', 0, 'r', NULL)`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `${job('domain')} VALUES (1, 1, 'res.partner', 'create', 1, 'r', '[]')`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `${job('domain')} VALUES (1, 1, 'res.partner', 'write', 0, 'w', '[]')`,
      ),
    ).toBeNull();
    expect(
      await sqlState(
        client,
        `${job('parent_id')} VALUES (1, 1, 'res.partner', 'create', 1, 'dup', NULL)`,
      ),
    ).toBeNull();
    expect(
      await sqlState(
        client,
        `${job('parent_id')} VALUES (1, 1, 'res.partner', 'create', 1, 'dup', NULL)`,
      ),
    ).toBe('23505');
  });
});

test('onboarding progress is unique per company, with and without a company', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(
      `INSERT INTO "Onboarding" (id, route_name) OVERRIDING SYSTEM VALUE VALUES (1, 'base')`,
    );
    await client.query(
      `INSERT INTO "OnboardingStep" (id, button_text) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Go"}')`,
    );
    const progress = (company: string) =>
      `INSERT INTO "OnboardingProgress" (onboarding_id, company_id) VALUES (1, ${company})`;
    expect(await sqlState(client, progress('1'))).toBeNull();
    expect(await sqlState(client, progress('1'))).toBe('23505');
    expect(await sqlState(client, progress('NULL'))).toBeNull();
    expect(await sqlState(client, progress('NULL'))).toBe('23505');
    const step = (company: string) =>
      `INSERT INTO "OnboardingProgressStep" (step_id, company_id) VALUES (1, ${company})`;
    expect(await sqlState(client, step('NULL'))).toBeNull();
    expect(await sqlState(client, step('NULL'))).toBe('23505');
  });
});

test('named unique constraints and foreign key actions follow the Odoo definitions', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`INSERT INTO "Addon" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'base')`);
    expect(await sqlState(client, `INSERT INTO "Addon" (name) VALUES ('base')`)).toBe('23505');
    await client.query(
      `INSERT INTO "Website" (name, user_id, company_id, domain) VALUES ('w', 7, 1, 'https://a.test')`,
    );
    expect(
      await sqlState(
        client,
        `INSERT INTO "Website" (name, user_id, company_id, domain) VALUES ('w2', 7, 1, 'https://a.test')`,
      ),
    ).toBe('23505');
    await client.query(`INSERT INTO "UserSettings" (user_id) VALUES (7)`);
    expect(await sqlState(client, `INSERT INTO "UserSettings" (user_id) VALUES (7)`)).toBe('23505');
    await client.query(`INSERT INTO "AddonDependency" (addon_id, name) VALUES (1, 'web')`);
    await client.query(
      `INSERT INTO "UserApiKey" (name, user_id, "index", key) VALUES ('k', 7, 'abcdefgh', 'h')`,
    );
    await client.query(`INSERT INTO "UserLog" (user_id) VALUES (7)`);
    await client.query(
      `INSERT INTO "PasskeyKey" (user_id, name, credential_identifier) VALUES (7, 'p', 'cred')`,
    );
    expect(
      await sqlState(
        client,
        `INSERT INTO "PasskeyKey" (name, credential_identifier) VALUES ('p2', 'cred')`,
      ),
    ).toBe('23505');
    // Website.user_id is RESTRICT: the user cannot go while a website points at it.
    expect(await sqlState(client, `DELETE FROM "User" WHERE id = 7`)).toBe('23001');
    await client.query(`DELETE FROM "Website"`);
    // Remaining user-owned rows: cascade (api key, settings) or set null (log, passkey owner).
    await client.query(`DELETE FROM "User" WHERE id = 7`);
    expect((await client.query(`SELECT 1 FROM "UserApiKey"`)).rowCount).toBe(0);
    expect((await client.query(`SELECT 1 FROM "UserSettings"`)).rowCount).toBe(0);
    expect((await client.query(`SELECT user_id FROM "UserLog"`)).rows).toEqual([{ user_id: null }]);
    expect((await client.query(`SELECT user_id FROM "PasskeyKey"`)).rows).toEqual([
      { user_id: null },
    ]);
    await client.query(`DELETE FROM "Addon" WHERE id = 1`);
    expect((await client.query(`SELECT 1 FROM "AddonDependency"`)).rowCount).toBe(0);
  });
});

test('sidecar tables are keyed by the core primary key and cascade with it', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`INSERT INTO "UserTourSetting" (user_id, tour_enabled) VALUES (7, true)`);
    expect(await sqlState(client, `INSERT INTO "UserTourSetting" (user_id) VALUES (7)`)).toBe(
      '23505',
    );
    await client.query(
      `INSERT INTO "PartnerGeolocation" (partner_id, should_be_geolocalized) VALUES (1, true)`,
    );
    await client.query(
      `INSERT INTO "PartnerAddressDetail" (partner_id, street_name) VALUES (1, 'Main')`,
    );
    await client.query(`DELETE FROM "User" WHERE id = 7`);
    expect((await client.query(`SELECT 1 FROM "UserTourSetting"`)).rowCount).toBe(0);
    await client.query(`DELETE FROM "Partner" WHERE id = 1`);
    expect((await client.query(`SELECT 1 FROM "PartnerGeolocation"`)).rowCount).toBe(0);
    expect((await client.query(`SELECT 1 FROM "PartnerAddressDetail"`)).rowCount).toBe(0);
  });
});
