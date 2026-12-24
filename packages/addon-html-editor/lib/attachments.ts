// Pure port of the ir.attachment image helpers.
// Source: odoo-old/addons/html_editor/models/ir_attachment.py
// (commit 67611077d3ee). ORM records and binary storage stay with the caller.

export const SUPPORTED_IMAGE_MIMETYPES: Readonly<Record<string, string>> = {
  'image/gif': '.gif',
  'image/jpe': '.jpe',
  'image/jpeg': '.jpeg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/svg+xml': '.svg',
  'image/webp': '.webp',
};

/** \`_get_media_fields\`: the fields read for the media dialog. */
export const MEDIA_FIELDS = [
  'original_id',
  'id',
  'name',
  'description',
  'mimetype',
  'checksum',
  'url',
  'type',
  'res_id',
  'res_model',
  'public',
  'access_token',
  'image_src',
  'image_width',
  'image_height',
];

export interface AttachmentLike {
  id: number;
  name: string;
  mimetype?: string | null;
  checksum?: string | null;
  url?: string | null;
  type?: string | null;
}

/** True when the mimetype (parameters ignored) is a supported image. */
export function isSupportedImageMimetype(mimetype: string | null | undefined): boolean {
  if (!mimetype) {
    return false;
  }
  return mimetype.split(';')[0] in SUPPORTED_IMAGE_MIMETYPES;
}

function quote(value: string): string {
  return encodeURIComponent(value).replace(/%2F/g, '/');
}

/** \`_compute_local_url\` for one attachment. */
export function attachmentLocalUrl(attachment: AttachmentLike): string {
  if (attachment.url) {
    return attachment.url;
  }
  return `/web/image/${attachment.id}?unique=${attachment.checksum}`;
}

/** \`_compute_image_src\` for one attachment. */
export function attachmentImageSrc(attachment: AttachmentLike): string | false {
  if (!isSupportedImageMimetype(attachment.mimetype)) {
    return false;
  }
  const url = attachment.url ?? '';
  if (attachment.type === 'url') {
    if (url.startsWith('/') && !url.startsWith('//')) {
      return url;
    }
    return `/web/image/${attachment.id}-redirect/${quote(attachment.name)}`;
  }
  const unique = attachment.checksum ? attachment.checksum.slice(0, 8) : '0';
  if (url) {
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}unique=${unique}`;
  }
  return `/web/image/${attachment.id}-${unique}/${quote(attachment.name)}`;
}
