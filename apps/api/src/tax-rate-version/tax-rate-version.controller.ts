import { Body, Controller, HttpCode, HttpStatus, Post, UseFilters } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';

import { TaxRateVersionSplitService } from './tax-rate-version-split.service';
import { TaxRateVersionSplitExceptionFilter } from './tax-rate-version.exception-filter';
import { TaxRateVersionPolicy } from './tax-rate-version.policy';
import {
  ConfirmTaxRateVersionSplitDto,
  ConfirmTaxRateVersionSplitResponseDto,
  TaxRateVersionSplitAppliedSegmentDto,
} from './dto/confirm-tax-rate-version-split.dto';
import {
  PreviewTaxRateVersionSplitDto,
  TaxRateVersionSplitPreviewDto,
  TaxRateVersionSplitSegmentDto,
} from './dto/preview-tax-rate-version-split.dto';

import type {
  TaxRateVersionSplitAppliedSegment,
  TaxRateVersionSplitPreview,
  TaxRateVersionSplitPreviewRequest,
  TaxRateVersionSplitResult,
  TaxRateVersionSplitSegment,
} from './tax-rate-version.types';

/**
 * The first authorized business route (ADR 0016, NestJS audit slice 6): it
 * exposes the existing tax-rate-version split service over HTTP. Each route
 * declares its capability through `@Can` (the policy maps it to pkg-access
 * `accounting.manageSettings`); the service keeps its record-level company
 * check. The global authentication guard requires a signed-in user, and the
 * authorization guard denies by default.
 */
@ApiTags('tax-rate-version')
@Controller('tax-rate-version')
@UseFilters(TaxRateVersionSplitExceptionFilter)
export class TaxRateVersionController {
  constructor(private readonly taxRateVersions: TaxRateVersionSplitService) {}

  @Can(TaxRateVersionPolicy, 'preview', companyIdFromPreviewBody)
  @Post('split/preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Preview splitting a tax rate version around a proposed period',
    description:
      'Read-only: returns the exact before/proposed/after segments and the original state to confirm later. Requires accounting.manageSettings on the tax company (ADR 0016).',
  })
  @ApiOkResponse({
    type: TaxRateVersionSplitPreviewDto,
    description: 'Exact segments; nothing was written.',
  })
  @ApiBadRequestResponse({ description: 'Malformed request, date or version.' })
  @ApiUnauthorizedResponse({ description: 'No authenticated user.' })
  @ApiForbiddenResponse({
    description: 'Missing capability, or the company is outside the principal scope.',
  })
  @ApiNotFoundResponse({ description: 'The tax was not found.' })
  @ApiConflictResponse({ description: 'No versions, stale preview or a constraint conflict.' })
  @ApiUnprocessableEntityResponse({ description: 'Unsupported or unrepresentable split.' })
  async preview(
    @Body() dto: PreviewTaxRateVersionSplitDto,
  ): Promise<TaxRateVersionSplitPreviewDto> {
    return toPreviewDto(
      await this.taxRateVersions.previewTaxRateVersionSplit(toPreviewRequest(dto)),
    );
  }

  @Can(TaxRateVersionPolicy, 'confirm', companyIdFromConfirmBody)
  @Post('split/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Confirm and apply a tax rate version split',
    description:
      'Revalidates the exact preview and the stored original under a row lock, then atomically applies the three segments. Requires accounting.manageSettings on the tax company (ADR 0016).',
  })
  @ApiOkResponse({
    type: ConfirmTaxRateVersionSplitResponseDto,
    description: 'The applied segments with their persisted version ids.',
  })
  @ApiBadRequestResponse({ description: 'Malformed request, or missing confirmed: true.' })
  @ApiUnauthorizedResponse({ description: 'No authenticated user.' })
  @ApiForbiddenResponse({
    description: 'Missing capability, or the company is outside the principal scope.',
  })
  @ApiNotFoundResponse({ description: 'The tax was not found.' })
  @ApiConflictResponse({ description: 'Stale or replayed preview, or a constraint conflict.' })
  @ApiUnprocessableEntityResponse({ description: 'Unsupported or unrepresentable split.' })
  async confirm(
    @Body() dto: ConfirmTaxRateVersionSplitDto,
  ): Promise<ConfirmTaxRateVersionSplitResponseDto> {
    const result = await this.taxRateVersions.confirmTaxRateVersionSplit(
      toPreviewDomain(dto.preview),
      { confirmed: dto.confirmation.confirmed },
    );
    return toConfirmResponseDto(result);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Raw JSON body: `@Can` resolvers run before the ValidationPipe. */
function requestBody(context: ExecutionContext): Record<string, unknown> | undefined {
  const request = context.switchToHttp().getRequest<{ body?: unknown }>();
  return isRecord(request.body) ? request.body : undefined;
}

function companyIdFromPreviewBody(context: ExecutionContext): readonly [unknown] {
  return [requestBody(context)?.companyId];
}

function companyIdFromConfirmBody(context: ExecutionContext): readonly [unknown] {
  const preview = requestBody(context)?.preview;
  return [isRecord(preview) ? preview.companyId : undefined];
}

function toPreviewRequest(dto: PreviewTaxRateVersionSplitDto): TaxRateVersionSplitPreviewRequest {
  return {
    taxId: BigInt(dto.taxId),
    companyId: BigInt(dto.companyId),
    proposed: {
      amountDecimal: dto.proposed.amountDecimal,
      amountType: dto.proposed.amountType,
      effectiveFrom: dto.proposed.effectiveFrom,
      effectiveTo: dto.proposed.effectiveTo,
    },
  };
}

function toSegmentDto(segment: TaxRateVersionSplitSegment): TaxRateVersionSplitSegmentDto {
  return {
    amountType: segment.amountType,
    amountDecimal: segment.amountDecimal,
    effectiveFrom: segment.effectiveFrom,
    effectiveTo: segment.effectiveTo,
  };
}

function toPreviewDto(preview: TaxRateVersionSplitPreview): TaxRateVersionSplitPreviewDto {
  return {
    taxId: preview.taxId.toString(),
    companyId: preview.companyId.toString(),
    original: {
      versionId: preview.original.versionId.toString(),
      amountType: preview.original.amountType,
      amountDecimal: preview.original.amountDecimal,
      effectiveFrom: preview.original.effectiveFrom,
      effectiveTo: preview.original.effectiveTo,
    },
    segments: [
      toSegmentDto(preview.segments[0]),
      toSegmentDto(preview.segments[1]),
      toSegmentDto(preview.segments[2]),
    ],
  };
}

function toSegmentDomain(segment: TaxRateVersionSplitSegmentDto): TaxRateVersionSplitSegment {
  return {
    amountType: segment.amountType,
    amountDecimal: segment.amountDecimal,
    effectiveFrom: segment.effectiveFrom,
    effectiveTo: segment.effectiveTo,
  };
}

function toPreviewDomain(preview: TaxRateVersionSplitPreviewDto): TaxRateVersionSplitPreview {
  return {
    taxId: BigInt(preview.taxId),
    companyId: BigInt(preview.companyId),
    original: {
      versionId: BigInt(preview.original.versionId),
      amountType: preview.original.amountType,
      amountDecimal: preview.original.amountDecimal,
      effectiveFrom: preview.original.effectiveFrom,
      effectiveTo: preview.original.effectiveTo,
    },
    segments: [
      toSegmentDomain(preview.segments[0]),
      toSegmentDomain(preview.segments[1]),
      toSegmentDomain(preview.segments[2]),
    ],
  };
}

function toAppliedSegmentDto(
  segment: TaxRateVersionSplitAppliedSegment,
): TaxRateVersionSplitAppliedSegmentDto {
  return { ...toSegmentDto(segment), versionId: segment.versionId.toString() };
}

function toConfirmResponseDto(
  result: TaxRateVersionSplitResult,
): ConfirmTaxRateVersionSplitResponseDto {
  return {
    taxId: result.taxId.toString(),
    companyId: result.companyId.toString(),
    segments: [
      toAppliedSegmentDto(result.segments[0]),
      toAppliedSegmentDto(result.segments[1]),
      toAppliedSegmentDto(result.segments[2]),
    ],
  };
}
