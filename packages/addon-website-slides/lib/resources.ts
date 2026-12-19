// Pure ports of slide.slide.resource of Odoo 20 website_slides.
// Source: odoo-old/addons/website_slides/models/slide_slide_resource.py.
// The binary storage and the ORM constraint machinery stay out of scope; the
// value computes and the constraint predicates are ported.

/** `resource_type` selection values. */
export type ResourceType = 'file' | 'url';

/**
 * `resource_type` reset (slide_slide_resource.py:35-43): a file resource has
 * no link, a url resource has no binary data. The kept value is returned
 * unchanged (Odoo re-assigns it to itself).
 */
export function resetResourceValues(values: {
  readonly resourceType: ResourceType;
  readonly data: string | null;
  readonly link: string | null;
}): { readonly data: string | null; readonly link: string | null } {
  return values.resourceType === 'file'
    ? { data: values.data, link: null }
    : { data: null, link: values.link };
}

/** True for a non-empty Odoo binary value. */
function hasData(data: string | null): boolean {
  return data !== null && data.length > 0;
}

/**
 * `_compute_name` (slide_slide_resource.py:45-55): an unnamed resource (or
 * one still called `Resource`) takes the file name for a file, the link for a
 * url, and stays `Resource` otherwise.
 */
export function resourceName(values: {
  readonly name: string | null;
  readonly resourceType: ResourceType;
  readonly data: string | null;
  readonly fileName: string | null;
  readonly link: string | null;
}): string | null {
  const toUpdate = !values.name || values.name === 'Resource';
  if (!toUpdate) return values.name;
  if (values.resourceType === 'file' && (hasData(values.data) || values.fileName)) {
    return values.fileName;
  }
  if (values.resourceType === 'url') return values.link;
  return 'Resource';
}

/**
 * `get_extension` (odoo/tools/mimetypes.py:346-366) as used by
 * `_compute_download_url`: an extension is a word of letters, digits,
 * underscores or dashes. Extensions up to four characters are trusted; longer
 * ones need the mimetypes database, which this port does not carry, so they
 * are treated as unknown (a documented gap).
 */
export function fileExtension(fileName: string | null): string {
  if (!fileName) return '';
  const stripped = fileName.replace(/^\.+/, '');
  const dot = stripped.lastIndexOf('.');
  if (dot < 0) return '';
  const extension = stripped.slice(dot + 1);
  if (!/^[\p{L}\p{N}_-]+$/u.test(extension)) return '';
  return extension.length <= 4 ? `.${extension.toLowerCase()}` : '';
}

/** werkzeug's `url_encode` for one value: quote_plus leaves `_.-~`. */
function urlQuotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+')
    .replace(/%7E/gi, '~');
}

/**
 * `_compute_download_url` (slide_slide_resource.py:57-68): the web/content
 * URL of the resource data, with the extension of the stored file name
 * appended to the name unless it already ends with it. An empty name has no
 * URL.
 */
export function resourceDownloadUrl(values: {
  readonly id: bigint;
  readonly name: string | null;
  readonly fileName: string | null;
}): string | null {
  if (!values.name) return null;
  const extension = values.fileName ? fileExtension(values.fileName) : '';
  const fileName = values.name.endsWith(extension) ? values.name : values.name + extension;
  return `/web/content/slide.slide.resource/${values.id}/data?download=true&filename=${urlQuotePlus(fileName)}`;
}

/** An Odoo constraint, named `<model>.<constraint attribute>`. */
export type ResourceConstraint =
  | 'slide.slide.resource._check_url'
  | 'slide.slide.resource._check_file_type'
  | 'slide.slide.resource._check_link_type';

export interface ResourceConstraintError {
  readonly constraint: ResourceConstraint;
  readonly message: string;
}

/**
 * The resource constraints: the SQL checks `_check_url` and
 * `_check_file_type` (slide_slide_resource.py:25-27) keep a url resource with
 * a link and a file resource without one; `_check_link_type` (:70-73) rejects
 * binary data on a non-file resource. PostgreSQL accepts NULL operands, so a
 * missing link is only an error for a url resource.
 */
export function checkResourceValues(values: {
  readonly name: string | null;
  readonly resourceType: ResourceType;
  readonly link: string | null;
  readonly data: string | null;
}): ResourceConstraintError[] {
  const errors: ResourceConstraintError[] = [];
  if (values.resourceType === 'url' && values.link === null) {
    errors.push({
      constraint: 'slide.slide.resource._check_url',
      message: 'A resource of type url must contain a link.',
    });
  }
  if (values.resourceType === 'file' && values.link !== null) {
    errors.push({
      constraint: 'slide.slide.resource._check_file_type',
      message: 'A resource of type file cannot contain a link.',
    });
  }
  if (values.resourceType !== 'file' && hasData(values.data)) {
    errors.push({
      constraint: 'slide.slide.resource._check_link_type',
      message: `Resource ${values.name ?? 'False'} is a link and should not contain a data file`,
    });
  }
  return errors;
}
