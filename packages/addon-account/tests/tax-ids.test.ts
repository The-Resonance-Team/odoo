// _compute_tax_ids with a fiscal position, against a pkg-tax fpos-mapping vector.
import { describe, expect, test } from 'bun:test';

import { computeMoveLineTaxIds } from '../index';

import { loadFixture } from './vector-helpers';

import type { MoveLineTaxIdsLine, MoveLineTaxIdsTax } from '../index';

interface FposMappingCase {
  name: string;
  input: {
    fiscalPosition: { id: string; taxMap: Record<string, string[]> } | null;
    destTaxes: { id: string; originalTaxIds: string[] }[];
    taxes: { id: string; fiscalPositionIds: string[] }[];
  };
  output: {
    computedTaxMap: Record<string, string[]>;
    taxIds: string[];
  };
}

describe('fiscal position mapping in _compute_tax_ids', () => {
  const { case: vectorCase, source } = loadFixture<FposMappingCase>('fpos-mapping.json');

  test(`${vectorCase.name} from ${source}: the mapped tax ids are the vector's`, () => {
    const input = vectorCase.input;
    const fiscalPosition =
      input.fiscalPosition === null
        ? null
        : {
            id: input.fiscalPosition.id,
            taxMap: new Map(Object.entries(input.fiscalPosition.taxMap)),
            accountMap: new Map<string, string>(),
          };
    const line: MoveLineTaxIdsLine = {
      id: 1,
      displayType: 'product',
      isImported: false,
      productId: 5,
      accountTaxIds: [],
      taxIds: [],
      productTaxIds: input.taxes.map((tax) => tax.id),
      productSupplierTaxIds: [],
    };
    const taxes: MoveLineTaxIdsTax[] = input.taxes.map((tax) => ({
      id: tax.id,
      typeTaxUse: 'sale',
      fiscalPositionIds: tax.fiscalPositionIds,
    }));
    const taxIds = computeMoveLineTaxIds(
      line,
      {
        moveType: 'out_invoice',
        fiscalPosition,
        companyVatDisabled: false,
        companySaleTaxId: null,
        quickEditMode: false,
      },
      {},
      taxes,
    );
    expect(taxIds).toEqual(vectorCase.output.taxIds);
  });
});
