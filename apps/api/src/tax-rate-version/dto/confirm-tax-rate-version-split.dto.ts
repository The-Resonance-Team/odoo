import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Equals, ValidateNested } from 'class-validator';

import {
  TaxRateVersionSplitPreviewDto,
  TaxRateVersionSplitSegmentDto,
} from './preview-tax-rate-version-split.dto';

/** Explicit confirmation intent. Not authorization: the route capability check runs first. */
export class TaxRateVersionSplitConfirmationDto {
  @ApiProperty({
    enum: [true],
    example: true,
    description: 'Explicit intent to write the split. The service rejects anything but true.',
  })
  @Equals(true)
  confirmed!: true;
}

export class ConfirmTaxRateVersionSplitDto {
  @ApiProperty({
    type: TaxRateVersionSplitPreviewDto,
    description: 'The exact preview returned by the preview route; the service revalidates it.',
  })
  @ValidateNested()
  @Type(() => TaxRateVersionSplitPreviewDto)
  preview!: TaxRateVersionSplitPreviewDto;

  @ApiProperty({ type: TaxRateVersionSplitConfirmationDto })
  @ValidateNested()
  @Type(() => TaxRateVersionSplitConfirmationDto)
  confirmation!: TaxRateVersionSplitConfirmationDto;
}

export class TaxRateVersionSplitAppliedSegmentDto extends TaxRateVersionSplitSegmentDto {
  @ApiProperty({
    type: String,
    example: '9101',
    description: 'Persisted version row id of this segment.',
  })
  versionId!: string;
}

export class ConfirmTaxRateVersionSplitResponseDto {
  @ApiProperty({ type: String, example: '9101' })
  taxId!: string;

  @ApiProperty({ type: String, example: '9101' })
  companyId!: string;

  @ApiProperty({
    type: () => TaxRateVersionSplitAppliedSegmentDto,
    isArray: true,
    minItems: 3,
    maxItems: 3,
    description: 'The applied [before, proposed, after] segments with their persisted ids.',
  })
  segments!: [
    TaxRateVersionSplitAppliedSegmentDto,
    TaxRateVersionSplitAppliedSegmentDto,
    TaxRateVersionSplitAppliedSegmentDto,
  ];
}
