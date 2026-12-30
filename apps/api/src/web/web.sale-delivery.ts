import { BadRequestException } from '@nestjs/common';

import { saleQuantity } from './web.sale-editability';

export const overageTemplateFields = {
  type: true,
  productTemplateSale: { select: { invoicePolicy: true } },
} as const;

interface DeliveryLine {
  productUomQty: unknown;
  qtyDelivered: unknown;
  product: {
    template: { type: string; productTemplateSale: { invoicePolicy: string } | null };
  } | null;
}

function finiteDelivery(value: number): number {
  if (!Number.isFinite(value)) {
    throw new BadRequestException('sale.order.line: nonfinite delivery result');
  }
  return value;
}

export function deliveryFraction(line: DeliveryLine): number {
  const ordered = saleQuantity(line.productUomQty, 'sale.order.line');
  if (ordered === 0) return 1;
  return finiteDelivery(saleQuantity(line.qtyDelivered, 'sale.order.line') / ordered);
}

export function saleOverage(line: DeliveryLine): number {
  const template = line.product?.template;
  if (template?.type !== 'service' || template.productTemplateSale?.invoicePolicy !== 'order') {
    return 0;
  }
  const delivered = saleQuantity(line.qtyDelivered, 'sale.order.line');
  const ordered = saleQuantity(line.productUomQty, 'sale.order.line');
  return Math.max(finiteDelivery(delivered - ordered), 0);
}
