import { expect, test } from 'bun:test';
import {
  isGiftCardOrEWalletLine,
  receiptShowsHash,
  receiptShowsOldUnitPrice,
  receiptShowsStandardUnitPrice,
  showOldUnitPriceFrontend,
  showOldUnitPriceReceipt,
  type FrontendConfigInput,
  type FrontendLineInput,
  type ReceiptConfigInput,
  type ReceiptLineInput,
} from '../index';

test('the hash block prints only when the order has a hash', () => {
  expect(receiptShowsHash('abc')).toBe(true);
  expect(receiptShowsHash('')).toBe(false);
  expect(receiptShowsHash(false)).toBe(false);
  expect(receiptShowsHash(null)).toBe(false);
});

test('the old unit price block needs a hash, a full receipt and the line flag', () => {
  expect(
    receiptShowsOldUnitPrice({ orderHash: 'abc', basicReceipt: false, showOldUnitPrice: true }),
  ).toBe(true);
  expect(
    receiptShowsOldUnitPrice({ orderHash: false, basicReceipt: false, showOldUnitPrice: true }),
  ).toBe(false);
  expect(
    receiptShowsOldUnitPrice({ orderHash: 'abc', basicReceipt: true, showOldUnitPrice: true }),
  ).toBe(false);
  expect(
    receiptShowsOldUnitPrice({ orderHash: 'abc', basicReceipt: false, showOldUnitPrice: false }),
  ).toBe(false);
});

test('the standard unit price t-if override', () => {
  expect(
    receiptShowsStandardUnitPrice({ orderHash: 'abc', basicReceipt: false, priceType: 'original' }),
  ).toBe(false);
  expect(
    receiptShowsStandardUnitPrice({ orderHash: 'abc', basicReceipt: false, priceType: 'manual' }),
  ).toBe(true);
  expect(
    receiptShowsStandardUnitPrice({ orderHash: false, basicReceipt: false, priceType: 'original' }),
  ).toBe(true);
  expect(
    receiptShowsStandardUnitPrice({ orderHash: 'abc', basicReceipt: true, priceType: 'manual' }),
  ).toBe(false);
});

const line: ReceiptLineInput = { priceType: 'manual', productId: 5 };
const config: ReceiptConfigInput = { tipProductId: 6 };

test('the Python receipt shows the old price for a plain manual line', () => {
  expect(showOldUnitPriceReceipt(line, config)).toBe(true);
  expect(showOldUnitPriceReceipt({ ...line, priceType: 'original' }, config)).toBe(false);
});

test('the Python receipt excludes tip products, rewards and event tickets', () => {
  expect(showOldUnitPriceReceipt(line, { ...config, tipProductId: 5 })).toBe(false);
  expect(showOldUnitPriceReceipt({ ...line, isRewardLine: true }, config)).toBe(false);
  expect(showOldUnitPriceReceipt({ ...line, isRewardLine: false }, config)).toBe(true);
  expect(showOldUnitPriceReceipt({ ...line, eventTicketId: 3 }, config)).toBe(false);
});

test('the Python receipt excludes discount and loyalty products', () => {
  expect(
    showOldUnitPriceReceipt(line, { ...config, modulePosDiscount: true, discountProductId: 5 }),
  ).toBe(false);
  expect(
    showOldUnitPriceReceipt(line, { ...config, modulePosDiscount: false, discountProductId: 5 }),
  ).toBe(true);
  expect(showOldUnitPriceReceipt(line, { ...config, loyaltyTriggerProductIds: [5] })).toBe(false);
  expect(showOldUnitPriceReceipt(line, { ...config, loyaltyTriggerProductIds: null })).toBe(true);
  expect(showOldUnitPriceReceipt(line, { ...config, loyaltyTriggerProductIds: [] })).toBe(true);
});

const frontendLine: FrontendLineInput = {
  priceType: 'manual',
  isTipLine: false,
  productId: 5,
  productTemplateId: 50,
};
const frontendConfig: FrontendConfigInput = {};

test('the frontend shows the old price for a plain manual line', () => {
  expect(showOldUnitPriceFrontend(frontendLine, frontendConfig)).toBe(true);
  expect(showOldUnitPriceFrontend({ ...frontendLine, priceType: 'original' }, frontendConfig)).toBe(
    false,
  );
});

test('the frontend excludes rewards, tips and event tickets', () => {
  expect(showOldUnitPriceFrontend({ ...frontendLine, isRewardLine: true }, frontendConfig)).toBe(
    false,
  );
  expect(showOldUnitPriceFrontend({ ...frontendLine, isTipLine: true }, frontendConfig)).toBe(
    false,
  );
  expect(showOldUnitPriceFrontend({ ...frontendLine, eventTicketId: 2 }, frontendConfig)).toBe(
    false,
  );
});

test('the frontend excludes gift-card and e-wallet lines', () => {
  expect(isGiftCardOrEWalletLine({ ...frontendLine, eWalletProgramId: 3 }, frontendConfig)).toBe(
    true,
  );
  expect(isGiftCardOrEWalletLine(frontendLine, { specialDisplayProductIds: [50] })).toBe(true);
  expect(isGiftCardOrEWalletLine(frontendLine, { specialDisplayProductIds: [51] })).toBe(false);
  expect(showOldUnitPriceFrontend({ ...frontendLine, eWalletProgramId: 3 }, frontendConfig)).toBe(
    false,
  );
  expect(showOldUnitPriceFrontend(frontendLine, { specialDisplayProductIds: [50] })).toBe(false);
});

test('the frontend excludes the discount product only when the module is on', () => {
  expect(
    showOldUnitPriceFrontend(frontendLine, { modulePosDiscount: true, discountProductId: 5 }),
  ).toBe(false);
  expect(
    showOldUnitPriceFrontend(frontendLine, { modulePosDiscount: false, discountProductId: 5 }),
  ).toBe(true);
  expect(
    showOldUnitPriceFrontend(frontendLine, { modulePosDiscount: true, discountProductId: false }),
  ).toBe(true);
});
