// _compute_totals and _compute_tax_totals against pkg-tax tax-totals vectors.
import { describe, expect, test } from 'bun:test';

import { computeMoveLineTotals, computeMoveTaxTotals } from '../index';

import {
  documentBaseLines,
  documentCompany,
  documentTax,
  loadFixture,
  toCamel,
} from './vector-helpers';

import type { TaxTotalsCase } from './vector-helpers';

for (const [fixture, label] of [
  ['tax-totals-excluded.json', 'excluded taxes'],
  ['tax-totals-included.json', 'included taxes'],
] as const) {
  const { case: vectorCase, source } = loadFixture<TaxTotalsCase>(fixture);
  describe(`tax totals (${label}) from ${source}`, () => {
    const company = documentCompany(vectorCase);
    const baseLines = documentBaseLines(vectorCase);

    vectorCase.input.lines.forEach((line, i) => {
      test(`${vectorCase.name}: _compute_totals of line ${i}`, () => {
        const totals = computeMoveLineTotals(
          {
            id: line.id,
            displayType: 'product',
            hasMove: true,
            isInvoice: true,
            directionSign: 1,
            invoiceCurrencyRate: vectorCase.input.rate,
            priceUnit: line.priceUnit,
            quantity: line.quantity,
            discount: line.discount,
            amountCurrency: 0,
            balance: 0,
            taxes: line.taxes.map((tax) => documentTax(tax, vectorCase.input.companyPriceInclude)),
            currency: vectorCase.input.currency,
            isRefund: line.isRefund,
            documentTaxMode: vectorCase.input.documentTaxMode,
          },
          company,
        );
        expect(totals.priceSubtotal).toBe(vectorCase.output.lines[i]!.totalExcludedCurrency);
        expect(totals.priceTotal).toBe(vectorCase.output.lines[i]!.totalIncludedCurrency);
      });
    });

    test(`${vectorCase.name}: _compute_tax_totals summary`, () => {
      const summary = computeMoveTaxTotals({
        moveType: 'out_invoice',
        baseLines,
        currency: vectorCase.input.currency,
        company,
        cashRounding: vectorCase.input.cashRounding,
        hasRoundingTaxLine: false,
        displayInvoiceTaxCompanyCurrency: false,
      });
      expect(summary).not.toBeNull();
      const { displayInCompanyCurrency, ...rest } = summary!;
      expect(displayInCompanyCurrency).toBe(false);
      expect(rest).toEqual(toCamel(vectorCase.output.summary));
    });

    test(`${vectorCase.name}: the extra _compute_tax_totals flags`, () => {
      const summary = computeMoveTaxTotals({
        moveType: 'out_invoice',
        baseLines,
        currency: vectorCase.input.currency,
        company,
        cashRounding: vectorCase.input.cashRounding,
        hasRoundingTaxLine: true,
        displayInvoiceTaxCompanyCurrency: true,
      })!;
      expect(summary.hasBiggestTaxCashRounding).toBe(true);
      const expectedDisplay =
        summary.hasTaxGroups &&
        vectorCase.input.company.currency.id !== vectorCase.input.currency.id;
      expect(summary.displayInCompanyCurrency).toBe(expectedDisplay);
    });

    test(`${vectorCase.name}: a non-invoice move has no tax totals`, () => {
      expect(
        computeMoveTaxTotals({
          moveType: 'entry',
          baseLines,
          currency: vectorCase.input.currency,
          company,
        }),
      ).toBeNull();
    });
  });
}
