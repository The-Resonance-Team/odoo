/** Stable error codes of the Malaysia localization port. */
export type MyErrorCode = 'unknown_template_default_target' | 'dangling_bundle_reference';

/**
 * A fail-closed data error: the port refuses to return a default or bundle
 * that points at something it does not contain, instead of silently dangling.
 */
export class MyDataError extends Error {
  readonly code: MyErrorCode;

  constructor(code: MyErrorCode, message: string) {
    super(message);
    this.name = 'MyDataError';
    this.code = code;
  }
}
