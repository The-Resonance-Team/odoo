import { Catch, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';

import { TaxRateVersionSplitError } from './tax-rate-version.errors';
import type { TaxRateVersionSplitErrorCode } from './tax-rate-version.errors';

/**
 * One HTTP status per domain error code. Request-shape and intent errors are
 * 400; a missing tax is 404; a tax outside the requested company is 403 (the
 * route already proved that company is in the caller's scope); state
 * conflicts (no versions, stale or replayed preview, constraint race) are
 * 409; well-formed but unsupported or unrepresentable splits are 422; an
 * unexpected driver failure is 500 and its details stay in the log.
 */
const STATUS_BY_CODE: Record<TaxRateVersionSplitErrorCode, HttpStatus> = {
  invalid_request: HttpStatus.BAD_REQUEST,
  confirmation_required: HttpStatus.BAD_REQUEST,
  invalid_date: HttpStatus.BAD_REQUEST,
  invalid_version: HttpStatus.BAD_REQUEST,
  tax_not_found: HttpStatus.NOT_FOUND,
  company_scope_mismatch: HttpStatus.FORBIDDEN,
  no_versions: HttpStatus.CONFLICT,
  stale_preview: HttpStatus.CONFLICT,
  constraint_violation: HttpStatus.CONFLICT,
  unsupported_preview: HttpStatus.UNPROCESSABLE_ENTITY,
  preview_out_of_domain: HttpStatus.UNPROCESSABLE_ENTITY,
  unrepresentable_amount: HttpStatus.UNPROCESSABLE_ENTITY,
  database_error: HttpStatus.INTERNAL_SERVER_ERROR,
};

const ERROR_NAME: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Bad Request',
  [HttpStatus.FORBIDDEN]: 'Forbidden',
  [HttpStatus.NOT_FOUND]: 'Not Found',
  [HttpStatus.CONFLICT]: 'Conflict',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'Unprocessable Entity',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Internal Server Error',
};

/** The adapter-agnostic subset of the HTTP response the filter writes through. */
interface JsonResponse {
  status(statusCode: number): { json(body: unknown): void };
}

@Catch(TaxRateVersionSplitError)
export class TaxRateVersionSplitExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(TaxRateVersionSplitExceptionFilter.name);

  catch(error: TaxRateVersionSplitError, host: ArgumentsHost): void {
    const status = STATUS_BY_CODE[error.code] ?? HttpStatus.INTERNAL_SERVER_ERROR;
    const response = host.switchToHttp().getResponse<JsonResponse>();
    let message = error.message;
    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(error.message, error.stack);
      message = 'Internal database error';
    }
    response.status(status).json({
      statusCode: status,
      code: error.code,
      error: ERROR_NAME[status] ?? 'Error',
      message,
    });
  }
}
