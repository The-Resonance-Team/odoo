import type { Prisma } from '@prisma/client';

export async function user(tx: Prisma.TransactionClient) {
  const partner = await tx.partner.create({
    data: { name: 'UI user partner' },
  });
  const currency = await tx.currency.create({
    data: { code: crypto.randomUUID(), symbol: '$' },
  });
  const companyPartner = await tx.partner.create({
    data: { name: 'UI company partner' },
  });
  const company = await tx.company.create({
    data: {
      name: crypto.randomUUID(),
      partnerId: companyPartner.id,
      currencyId: currency.id,
    },
  });
  return tx.user.create({
    data: {
      login: crypto.randomUUID(),
      partnerId: partner.id,
      defaultCompanyId: company.id,
    },
  });
}

export async function language(tx: Prisma.TransactionClient) {
  const code = crypto.randomUUID();
  return tx.language.create({
    data: {
      name: code,
      code,
      urlCode: code,
      direction: 'ltr',
      dateFormat: 'yyyy-MM-dd',
      timeFormat: '%H:%M:%S',
      weekStart: '1',
      grouping: '[3,0]',
      decimalPoint: '.',
    },
  });
}
