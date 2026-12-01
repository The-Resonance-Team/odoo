// Repartition lines shared by the unit tests.
import type { RepartitionLineInput } from '@odoo/pkg-tax';

type Line = Omit<RepartitionLineInput, 'documentType'>;

/** The lines of one document type, so a test can write the invoice and the refund side once. */
export const forDocument = (
  documentType: RepartitionLineInput['documentType'],
  lines: readonly Line[],
): RepartitionLineInput[] => lines.map((line) => ({ ...line, documentType }));

/** `test_repartition_line_in`: a base line, a tax line of +100% and one of -100% (reverse charge). */
export const REVERSE_CHARGE: RepartitionLineInput[] = [
  ...forDocument('invoice', [
    { id: 1, factorPercent: 100, repartitionType: 'base' },
    { id: 2, factorPercent: 100, repartitionType: 'tax' },
    { id: 3, factorPercent: -100, repartitionType: 'tax' },
  ]),
  ...forDocument('refund', [
    { id: 4, factorPercent: 100, repartitionType: 'base' },
    { id: 5, factorPercent: 100, repartitionType: 'tax' },
    { id: 6, factorPercent: -100, repartitionType: 'tax' },
  ]),
];
