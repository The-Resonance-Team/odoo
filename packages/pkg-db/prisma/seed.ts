/**
 * Seed the web client bootstrap data: one language, one currency, the main
 * company, the admin user, the base groups and the home menu/action.
 *
 * Run from the repository root with DATABASE_URL set (the root .env):
 *   bun packages/pkg-db/prisma/seed.ts
 *
 * Idempotent: every row is upserted by its natural key (or by the external id
 * that names it), so re-running restores the same bootstrap state.
 */
import { getPrisma } from '../src';

const prisma = getPrisma();

const USD = 'USD';
const MAIN_COMPANY = 'My Company';
const ADMIN_LOGIN = 'admin';

interface RoleDefinition {
  readonly xmlid: { readonly module: string; readonly name: string };
  readonly label: string;
  readonly implies: readonly string[];
}

const ROLES: readonly RoleDefinition[] = [
  {
    xmlid: { module: 'base', name: 'group_user' },
    label: 'Internal User',
    implies: [],
  },
  {
    xmlid: { module: 'base', name: 'group_erp_manager' },
    label: 'Access Rights',
    implies: ['base.group_user'],
  },
  {
    xmlid: { module: 'base', name: 'group_system' },
    label: 'Settings',
    implies: ['base.group_erp_manager'],
  },
];

/** Find a record through its external id, creating it with `create` otherwise. */
async function ensureExternal(
  modelName: string,
  xmlid: { readonly module: string; readonly name: string },
  create: () => Promise<bigint>,
): Promise<bigint> {
  const existing = await prisma.externalIdentifier.findUnique({ where: { module_name: xmlid } });
  if (existing?.recordId !== null && existing?.recordId !== undefined) return existing.recordId;
  const recordId = await create();
  await prisma.externalIdentifier.upsert({
    where: { module_name: xmlid },
    create: { ...xmlid, modelName, recordId },
    update: { modelName, recordId },
  });
  return recordId;
}

async function main(): Promise<void> {
  // The English language row: Odoo's defaults, so the translations endpoint
  // serves strftime formats the frontend converts to its own date formats.
  await prisma.language.upsert({
    where: { code: 'en_US' },
    create: {
      name: 'English (US)',
      code: 'en_US',
      isoCode: 'en_US',
      urlCode: 'en_US',
      direction: 'ltr',
      dateFormat: '%m/%d/%Y',
      timeFormat: '%H:%M:%S',
      weekStart: '7',
      grouping: '[3,0]',
      decimalPoint: '.',
      thousandsSeparator: ',',
      active: true,
    },
    update: {
      direction: 'ltr',
      dateFormat: '%m/%d/%Y',
      timeFormat: '%H:%M:%S',
      weekStart: '7',
      grouping: '[3,0]',
      decimalPoint: '.',
      thousandsSeparator: ',',
      active: true,
    },
  });

  const currency = await prisma.currency.upsert({
    where: { code: USD },
    create: {
      code: USD,
      symbol: '$',
      fullName: 'US Dollar',
      decimalPlaces: 2,
      rounding: 0.01,
      active: true,
      position: 'before',
      unitLabel: { en_US: 'Dollar' },
      subunitLabel: { en_US: 'Cent' },
    },
    update: { active: true },
  });

  let company = await prisma.company.findUnique({ where: { name: MAIN_COMPANY } });
  if (company === null) {
    const partner = await prisma.partner.create({
      data: { name: MAIN_COMPANY, isCompany: true, type: 'contact' },
    });
    company = await prisma.company.create({
      data: {
        name: MAIN_COMPANY,
        partnerId: partner.id,
        currencyId: currency.id,
        sequence: 1,
      },
    });
  } else if (company.currencyId !== currency.id) {
    company = await prisma.company.update({
      where: { id: company.id },
      data: { currencyId: currency.id },
    });
  }

  // The home action, found by its unique path, and its client row.
  const action = await prisma.action.upsert({
    where: { path: 'home' },
    create: {
      name: { en_US: 'Home' },
      type: 'ir.actions.client',
      bindingType: 'action',
      path: 'home',
    },
    update: { name: { en_US: 'Home' }, type: 'ir.actions.client' },
  });
  await prisma.actionClient.upsert({
    where: { actionId: action.id },
    create: { actionId: action.id, tag: 'home', context: '{}' },
    update: { tag: 'home', context: '{}' },
  });

  // The Apps menu opening the home action, found through its external id.
  const menuId = await ensureExternal(
    'ir.ui.menu',
    { module: 'base', name: 'menu_apps' },
    async () => {
      const menu = await prisma.menu.create({
        data: {
          name: { en_US: 'Apps' },
          sequence: 1,
          actionReference: `ir.actions.client,${action.id}`,
        },
      });
      return menu.id;
    },
  );
  await prisma.menu.update({
    where: { id: menuId },
    data: { name: { en_US: 'Apps' }, actionReference: `ir.actions.client,${action.id}` },
  });

  // Admin user with the home action and the main company.
  // The dev password is 'admin', a @nestjs/authentication scrypt hash (the
  // package is an app dependency, so the seed cannot hash), kept in the
  // UserCredential table so a user read never returns it. A password changed
  // later is kept: the seed only fills an absent credential.
  const ADMIN_PASSWORD_HASH =
    '$scrypt$ln=17,r=8,p=1$6z2l6IdspfdYW2lGgbbOoA$OqqBAB6cvrM3cnx/0A4BbmeiaNJyprR4gU7cDnWuHRQ';
  let user = await prisma.user.findUnique({ where: { login: ADMIN_LOGIN } });
  if (user === null) {
    const partner = await prisma.partner.create({
      data: { name: 'Administrator', type: 'contact' },
    });
    user = await prisma.user.create({
      data: {
        login: ADMIN_LOGIN,
        partnerId: partner.id,
        defaultCompanyId: company.id,
        actionId: action.id,
        active: true,
      },
    });
  } else {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { defaultCompanyId: company.id, actionId: action.id },
    });
  }
  await prisma.userCredential.upsert({
    where: { userId: user.id },
    create: { userId: user.id, password: ADMIN_PASSWORD_HASH },
    update: {},
  });
  await prisma.userCompany.upsert({
    where: { userId_companyId: { userId: user.id, companyId: company.id } },
    create: { userId: user.id, companyId: company.id },
    update: {},
  });
  await ensureExternal('res.users', { module: 'base', name: 'user_admin' }, async () => user.id);
  await ensureExternal(
    'res.company',
    { module: 'base', name: 'main_company' },
    async () => company.id,
  );

  // Base groups, their implications, and the admin's membership.
  const roleIds = new Map<string, bigint>();
  await Promise.all(
    ROLES.map(async (role) => {
      const id = await ensureExternal('res.groups', role.xmlid, async () => {
        const created = await prisma.role.create({
          data: { name: { en_US: role.label }, isShared: false, sequence: 1 },
        });
        return created.id;
      });
      roleIds.set(`${role.xmlid.module}.${role.xmlid.name}`, id);
    }),
  );
  await Promise.all(
    ROLES.flatMap((role) =>
      role.implies.map(async (implied) => {
        const roleId = roleIds.get(`${role.xmlid.module}.${role.xmlid.name}`)!;
        const impliedRoleId = roleIds.get(implied)!;
        await prisma.roleInheritance.upsert({
          where: { roleId_impliedRoleId: { roleId, impliedRoleId } },
          create: { roleId, impliedRoleId },
          update: {},
        });
      }),
    ),
  );
  const systemGroupId = roleIds.get('base.group_system')!;
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: systemGroupId } },
    create: { userId: user.id, roleId: systemGroupId },
    update: {},
  });

  process.stdout.write(
    `seeded: company ${company.id} (${company.name}), user ${user.id} (${user.login}), ` +
      `menu ${menuId}, action ${action.id}, groups ${[...roleIds.values()].join(', ')}, currency ${currency.code}\n`,
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
