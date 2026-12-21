import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@odoo/pkg-db';
import { createObjectStorage, type ObjectStorage } from '@odoo/pkg-storage';

/** One /web/image request, parsed from the url and query. */
export interface ImageRequest {
  readonly model: string;
  readonly id: string;
  readonly field: string;
  readonly filename?: string;
  readonly accessToken?: string;
  /** Odoo's `unique` parameter: the content is immutable, cache it for a year. */
  readonly unique?: boolean;
  /** Whether the request carries an authenticated session. */
  readonly hasSession: boolean;
}

/** The bytes and Odoo's response headers of one image. */
export interface ImageContent {
  readonly bytes: Uint8Array;
  readonly headers: Readonly<Record<string, string>>;
}

/** The dependencies of the resolver, so tests pass a fake Prisma and storage. */
export interface ImageDeps {
  readonly prisma: PrismaService;
  readonly storage: ObjectStorage | null;
}

/** The attachment columns /web/image reads: its metadata and both byte sources. */
const ATTACHMENT_FIELDS = {
  id: true,
  name: true,
  mimetype: true,
  checksum: true,
  isPublic: true,
  accessToken: true,
  databaseData: true,
  storedFilename: true,
  updatedAt: true,
} as const;

type Attachment = {
  readonly name: string;
  readonly mimetype: string | null;
  readonly checksum: string | null;
  readonly isPublic: boolean | null;
  readonly accessToken: string | null;
  readonly databaseData: Uint8Array | null;
  readonly storedFilename: string | null;
  readonly updatedAt: Date | null;
};

const ONE_YEAR = 31536000;

/** Odoo's ir.attachment lookup of one binary field value. */
async function findAttachment(
  prisma: PrismaService,
  request: ImageRequest,
  id: bigint,
): Promise<Attachment | null> {
  if (request.model === 'ir.attachment') {
    // /web/image/ir.attachment/<id>/raw reads the attachment itself; any other
    // field of it is not a streamable binary (Odoo then shows a placeholder).
    if (request.field !== 'raw' && request.field !== 'datas') return null;
    return await prisma.client.attachment.findUnique({
      where: { id },
      select: ATTACHMENT_FIELDS,
    });
  }
  // Odoo searches the attachment of the field: res_model/res_id/res_field,
  // limit 1, default order (id desc).
  return await prisma.client.attachment.findFirst({
    where: {
      resourceModel: request.model,
      resourceId: id,
      resourceField: request.field,
    },
    orderBy: { id: 'desc' },
    select: ATTACHMENT_FIELDS,
  });
}

/** Constant-time access-token comparison, like Odoo's consteq(). */
function sameToken(expected: string, given: string): boolean {
  const encoder = new TextEncoder();
  const a = encoder.encode(expected);
  const b = encoder.encode(given);
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) difference |= a[index] ^ b[index];
  return difference === 0;
}

/**
 * Odoo's ir.attachment._can_return_content: a public attachment and a valid
 * access token are readable without a session; anything else needs one.
 * Record rules of the linked record are not modelled by the rewrite.
 */
function canRead(attachment: Attachment, request: ImageRequest): boolean {
  if (attachment.isPublic === true) return true;
  if (request.accessToken && attachment.accessToken) {
    return sameToken(attachment.accessToken, request.accessToken);
  }
  return request.hasSession;
}

/** The attachment bytes: database_data first, then the file store. */
async function bytesOf(
  attachment: Attachment,
  storage: ObjectStorage | null,
): Promise<Uint8Array | null> {
  if (attachment.databaseData !== null) return attachment.databaseData;
  if (attachment.storedFilename !== null && storage !== null) {
    return await storage.read(attachment.storedFilename);
  }
  return null;
}

const SNIFFS: readonly {
  readonly mimetype: string;
  readonly magic: readonly number[];
  readonly offset?: number;
}[] = [
  { mimetype: 'image/png', magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mimetype: 'image/jpeg', magic: [0xff, 0xd8, 0xff] },
  { mimetype: 'image/gif', magic: [0x47, 0x49, 0x46, 0x38] },
  { mimetype: 'image/bmp', magic: [0x42, 0x4d] },
  { mimetype: 'image/webp', magic: [0x57, 0x45, 0x42, 0x50], offset: 8 },
  { mimetype: 'image/x-icon', magic: [0x00, 0x00, 0x01, 0x00] },
  { mimetype: 'application/pdf', magic: [0x25, 0x50, 0x44, 0x46] },
  { mimetype: 'image/svg+xml', magic: [0x3c, 0x73, 0x76, 0x67] },
];

/** Odoo's guess_mimetype fallback when the attachment has no mimetype. */
function sniffMimetype(bytes: Uint8Array): string {
  for (const { mimetype, magic, offset = 0 } of SNIFFS) {
    if (bytes.length < offset + magic.length) continue;
    if (magic.every((byte, index) => bytes[offset + index] === byte)) return mimetype;
  }
  return 'application/octet-stream';
}

/** RFC 6266 filename* quoting: percent-encode what the header reserves. */
function quoteFilename(filename: string): string {
  let encoded: string;
  try {
    encoded = encodeURIComponent(filename);
  } catch {
    // A lone surrogate cannot be encoded; keep the header well formed.
    encoded = encodeURIComponent(filename.replace(/[\uD800-\uDFFF]/g, '_'));
  }
  return encoded.replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** Odoo's inline disposition, with an ASCII fallback for old clients. */
function contentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `inline; filename="${ascii}"; filename*=UTF-8''${quoteFilename(filename)}`;
}

/**
 * Werkzeug's send_file cache headers as Odoo patches them for a stream:
 * no-cache (plus private for a non-public attachment) by default, one year
 * and immutable for a unique content.
 */
function cacheControl(isPublic: boolean, unique: boolean): string {
  if (!unique) return isPublic ? 'no-cache' : 'no-cache, private';
  return `max-age=${ONE_YEAR}, ${isPublic ? 'public' : 'private'}, immutable`;
}

/**
 * Resolves one /web/image request to the bytes of its ir.attachment and the
 * headers Odoo's binary controller sends. A missing attachment or byte source
 * is a 404; a non-public attachment without a session is a 403.
 */
export async function resolveImage(deps: ImageDeps, request: ImageRequest): Promise<ImageContent> {
  if (!/^\d+$/.test(request.id)) throw new NotFoundException('No record found');
  const attachment = await findAttachment(deps.prisma, request, BigInt(request.id));
  if (attachment === null) throw new NotFoundException('No record found');
  if (!canRead(attachment, request)) {
    throw new ForbiddenException('You are not allowed to access this attachment');
  }
  const bytes = await bytesOf(attachment, deps.storage);
  if (bytes === null) throw new NotFoundException('No content found');
  const filename = (request.filename ?? attachment.name).replace(/[\r\n]/g, '_');
  const mimetype = attachment.mimetype ?? sniffMimetype(bytes);
  const headers: Record<string, string> = {
    'Content-Type': mimetype,
    'Content-Disposition': contentDisposition(filename),
    'Cache-Control': cacheControl(attachment.isPublic === true, request.unique === true),
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'",
  };
  if (attachment.checksum) headers.ETag = `"${attachment.checksum}"`;
  if (attachment.updatedAt) headers['Last-Modified'] = attachment.updatedAt.toUTCString();
  return { bytes, headers };
}

/**
 * The /web/image endpoint of the webclient: avatars, company logos and
 * attachment previews, read from ir.attachment like Odoo's ir.binary helper.
 * The S3 storage is built once from the env, and stays null when the bucket is
 * not configured (an attachment stored only in the file store then reads 404).
 */
@Injectable()
export class WebImageService {
  private storageBuilt = false;
  private storageValue: ObjectStorage | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  resolve(request: ImageRequest): Promise<ImageContent> {
    return resolveImage({ prisma: this.prisma, storage: this.storage() }, request);
  }

  private storage(): ObjectStorage | null {
    if (!this.storageBuilt) {
      this.storageValue =
        this.config.get<string>('STORAGE_DRIVER') === 's3'
          ? createObjectStorage({
              endpoint: this.config.get<string>('S3_ENDPOINT'),
              region: this.config.get<string>('S3_REGION'),
              bucket: this.config.get<string>('S3_BUCKET'),
              accessKeyId: this.config.get<string>('AWS_ACCESS_KEY_ID'),
              secretAccessKey: this.config.get<string>('AWS_SECRET_ACCESS_KEY'),
            })
          : null;
      this.storageBuilt = true;
    }
    return this.storageValue;
  }
}
