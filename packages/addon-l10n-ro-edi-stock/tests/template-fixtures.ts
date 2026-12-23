import { getTemplateData } from '../index';
import type { PartnerRef, TemplateInput, TemplateMoveRef } from '../index';

// Shared values for the template tests, mirroring the partners of
// l10n_ro_edi_stock/tests/{common,test_etransport_flows}.py. product_a has
// standard_price 800.0 (account/tests/common.py:102).

export const company: PartnerRef = {
  name: 'company_1_data',
  vat: '9000123456789',
  countryCode: 'RO',
  stateCode: 'BT',
  city: 'Botosani',
  street: 'Calea Nationala 85',
  zip: '710052',
};

export const customer: PartnerRef = {
  name: 'RO Customer',
  vat: 'RO1234567897',
  countryCode: 'RO',
  stateCode: 'BV',
  city: 'Bran',
  street: 'Strada General Traian Moșoiu 24',
  zip: '507025',
};

export const shippingPartner: PartnerRef = {
  name: 'RO Shipping Partner',
  vat: '8001011234567',
  countryCode: 'RO',
  stateCode: 'CS',
  city: 'Caransebes',
  street: 'Strada Mihai Viteazul 22',
};

export const product = {
  name: 'product_a',
  standardPrice: 800,
  intrastatCode: false as const,
};

export function move(overrides: Partial<TemplateMoveRef> = {}): TemplateMoveRef {
  return {
    vendor: customer,
    partner: customer,
    product,
    productQty: 10,
    uneceCode: 'C62',
    weight: 10,
    moveLines: [],
    ...overrides,
  };
}

export const base: TemplateInput = {
  sendType: 'send',
  partner: customer,
  transportPartner: shippingPartner,
  company,
  scheduledDate: '2025-01-14 10:00:00',
  name: 'company_1_data picking',
  operationType: '30',
  operationScope: '705',
  moves: [move()],
  vehicleNumber: 'BN18CTL',
  trailer1Number: false,
  trailer2Number: false,
  startLocType: 'location',
  endLocType: 'location',
  remarks: false,
  pickingType: { code: 'outgoing', warehousePartner: company },
  startBcp: false,
  endBcp: false,
  startCustomsOffice: false,
  endCustomsOffice: false,
};

export function template(overrides: Partial<TemplateInput> = {}) {
  return getTemplateData({ ...base, ...overrides });
}
