import { validateEtransportData } from '../index';
import type { EtransportValidationInput, PartnerRef } from '../index';

// Shared values for the validation tests. Source: the partners built in
// l10n_ro_edi_stock/tests/{common,test_etransport_flows}.py.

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

export const base: EtransportValidationInput = {
  company: { accessToken: 'some access token' },
  transportPartner: shippingPartner,
  operationType: '30',
  operationScope: '705',
  vehicleNumber: 'BN18CTL',
  trailer1Number: false,
  trailer2Number: false,
  hasIntrastatCodeField: false,
  moveLines: [],
  startLocType: 'location',
  endLocType: 'location',
  pickingType: { code: 'outgoing', warehousePartner: company },
  partner: customer,
  moves: [],
};

export function validate(overrides: Partial<EtransportValidationInput>): string[] {
  return validateEtransportData({ ...base, ...overrides });
}
