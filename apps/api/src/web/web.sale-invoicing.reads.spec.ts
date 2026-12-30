import { expect, test } from 'bun:test';
import { callModel } from './web.orm';
import { writePrisma, orderRow, sessionUser, header } from './web.sale-order.spec-support';

const model = 'sale.order';
const closed = () =>
  writePrisma({ saleOrder: [orderRow({ invoicingClosed: true, invoiceStatus: 'invoiced' })] });
for (const field of ['invoicing_closed', 'invoice_status']) {
  test.each(['write', 'create', 'web_save', 'copy'])('%s refuses ' + field, async (method) => {
    const { prisma, state } = closed();
    const before = structuredClone(state);
    const values = { [field]: field === 'invoice_status' ? 'no' : false };
    await expect(
      callModel(
        prisma,
        { model, method, args: method === 'create' ? [{ ...header, ...values }] : [[10], values] },
        sessionUser,
      ),
    ).rejects.toThrow(`${model}.${field} is not writable`);
    expect(state).toEqual(before);
  });
}
test('copy drops manual closure and stored status', async () => {
  const { prisma, state } = closed();
  const id = await callModel(
    prisma,
    { model, method: 'copy', args: [[10], { name: 'Copy' }] },
    sessionUser,
  );
  expect(state.saleOrder[1]?.id).toBe(BigInt(Number(id)));
  expect(state.saleOrder[1]?.invoicingClosed).toBeUndefined();
  expect(state.saleOrder[1]?.invoiceStatus).toBeUndefined();
  expect(
    await callModel(writePrisma(state).prisma, {
      model,
      method: 'read',
      args: [[id], ['invoicing_closed']],
    }),
  ).toMatchObject([{ invoicing_closed: false }]);
});
test('metadata, null read and ordinary save project persisted values', async () => {
  const { prisma } = writePrisma({
    saleOrder: [orderRow({ invoicingClosed: null, invoiceStatus: 'upselling' })],
  });
  expect(
    await callModel(prisma, { model, method: 'fields_get', args: [['invoicing_closed']] }),
  ).toMatchObject({
    invoicing_closed: { type: 'boolean', string: 'Manually Closed For Invoicing', readonly: true },
  });
  const specification = { invoicing_closed: {}, invoice_status: {} };
  expect(
    await callModel(prisma, { model, method: 'web_read', args: [[10]], kwargs: { specification } }),
  ).toMatchObject([{ invoicing_closed: false, invoice_status: 'upselling' }]);
  expect(
    await callModel(
      closed().prisma,
      { model, method: 'web_save', args: [[10], { name: 'Changed' }], kwargs: { specification } },
      sessionUser,
    ),
  ).toMatchObject([{ invoicing_closed: true, invoice_status: 'invoiced' }]);
});
