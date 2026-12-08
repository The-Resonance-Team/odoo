import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsIn,
  IsString,
  Matches,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import type { TaxRateVersionInput } from '@odoo/pkg-tax/rate-version';

/** Calculation types the persisted version row can hold (pkg-tax TaxRateVersionInput). */
export const TAX_RATE_VERSION_AMOUNT_TYPES = [
  'percent',
  'division',
  'fixed',
  'code',
  'group',
] as const;

const DECIMAL_ID = /^[1-9][0-9]*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Plain decimal text: no exponent, no leading zeros, no plus sign (see validateProposedAmountDecimal). */
const PLAIN_DECIMAL = /^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/;

/** Accepts a safe JSON integer id and turns it into its exact decimal text; strings stay as sent. */
const toDecimalIdText = ({ value }: { value: unknown }): unknown =>
  typeof value === 'number' ? String(value) : value;

export class ProposedTaxRateVersionSplitDto {
  @ApiProperty({
    type: String,
    example: '8',
    description:
      'Exact plain decimal text for the proposed amount. It must round-trip through a JS number without rounding or the service rejects it.',
  })
  @IsString()
  @Matches(PLAIN_DECIMAL)
  amountDecimal!: string;

  @ApiProperty({
    enum: [...TAX_RATE_VERSION_AMOUNT_TYPES],
    example: 'percent',
    description: 'Calculation type of the proposed version.',
  })
  @IsIn(TAX_RATE_VERSION_AMOUNT_TYPES)
  amountType!: TaxRateVersionInput['amountType'];

  @ApiProperty({
    type: String,
    example: '2026-07-01',
    description: 'Inclusive first day of the proposed period (YYYY-MM-DD).',
  })
  @IsString()
  @Matches(DATE)
  effectiveFrom!: string;

  @ApiProperty({
    type: String,
    example: '2026-12-31',
    description: 'Inclusive last day of the proposed period (YYYY-MM-DD).',
  })
  @IsString()
  @Matches(DATE)
  effectiveTo!: string;
}

export class PreviewTaxRateVersionSplitDto {
  @ApiProperty({ type: String, example: '9101', description: 'Tax id (positive decimal).' })
  @Transform(toDecimalIdText)
  @IsString()
  @Matches(DECIMAL_ID)
  taxId!: string;

  @ApiProperty({
    type: String,
    example: '9101',
    description: 'Company id the tax must belong to (positive decimal).',
  })
  @Transform(toDecimalIdText)
  @IsString()
  @Matches(DECIMAL_ID)
  companyId!: string;

  @ApiProperty({ type: ProposedTaxRateVersionSplitDto })
  @ValidateNested()
  @Type(() => ProposedTaxRateVersionSplitDto)
  proposed!: ProposedTaxRateVersionSplitDto;
}

export class TaxRateVersionSplitSegmentDto {
  @ApiProperty({ enum: [...TAX_RATE_VERSION_AMOUNT_TYPES], example: 'percent' })
  @IsIn(TAX_RATE_VERSION_AMOUNT_TYPES)
  amountType!: TaxRateVersionInput['amountType'];

  @ApiProperty({ type: String, example: '10' })
  @IsString()
  amountDecimal!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-06-30',
    description: 'Inclusive first day, or null when unbounded on that side.',
  })
  @ValidateIf((_object: unknown, value: unknown) => value !== null)
  @IsString()
  @Matches(DATE)
  effectiveFrom!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-06-30',
    description: 'Inclusive last day, or null when unbounded on that side.',
  })
  @ValidateIf((_object: unknown, value: unknown) => value !== null)
  @IsString()
  @Matches(DATE)
  effectiveTo!: string | null;
}

export class TaxRateVersionSplitOriginalDto {
  @ApiProperty({ type: String, example: '9101', description: 'Stored version row id.' })
  @Transform(toDecimalIdText)
  @IsString()
  @Matches(DECIMAL_ID)
  versionId!: string;

  @ApiProperty({ enum: [...TAX_RATE_VERSION_AMOUNT_TYPES], example: 'percent' })
  @IsIn(TAX_RATE_VERSION_AMOUNT_TYPES)
  amountType!: TaxRateVersionInput['amountType'];

  @ApiProperty({ type: String, example: '10' })
  @IsString()
  amountDecimal!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    default: null,
    description: 'Always null: the original all-time version is unbounded on both sides.',
  })
  @Equals(null)
  effectiveFrom!: null;

  @ApiProperty({
    type: String,
    nullable: true,
    default: null,
    description: 'Always null: the original all-time version is unbounded on both sides.',
  })
  @Equals(null)
  effectiveTo!: null;
}

/**
 * The exact preview contract: both the preview response and the part of the
 * confirmation request that is echoed back. Ids cross HTTP as decimal
 * strings because they are bigint in the domain and JSON has no bigint.
 */
export class TaxRateVersionSplitPreviewDto {
  @ApiProperty({ type: String, example: '9101' })
  @Transform(toDecimalIdText)
  @IsString()
  @Matches(DECIMAL_ID)
  taxId!: string;

  @ApiProperty({ type: String, example: '9101' })
  @Transform(toDecimalIdText)
  @IsString()
  @Matches(DECIMAL_ID)
  companyId!: string;

  @ApiProperty({ type: TaxRateVersionSplitOriginalDto })
  @ValidateNested()
  @Type(() => TaxRateVersionSplitOriginalDto)
  original!: TaxRateVersionSplitOriginalDto;

  @ApiProperty({
    type: () => TaxRateVersionSplitSegmentDto,
    isArray: true,
    minItems: 3,
    maxItems: 3,
    description: 'Exactly [before, proposed, after] in chronological order, inclusive bounds.',
  })
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => TaxRateVersionSplitSegmentDto)
  segments!: [
    TaxRateVersionSplitSegmentDto,
    TaxRateVersionSplitSegmentDto,
    TaxRateVersionSplitSegmentDto,
  ];
}
