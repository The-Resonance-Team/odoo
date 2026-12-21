import { Controller, Get, Headers, Param, Query, Res } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { WebImageService } from './web.image';

import type { NodeResponse } from '@nestjs/platform-node';

/**
 * Odoo's /web/image route (addons/web/controllers/binary.py:content_image):
 * the binary field of a record, read as an ir.attachment. The route is
 * auth='public' in Odoo: it is always reachable, and the attachment's own
 * access rules decide whether the bytes are returned (public attachments are
 * readable, the others need a session). Optional authentication reads the
 * session cookie when the browser sends one.
 */
@ApiTags('web')
@Controller('web/image')
export class WebImageController {
  constructor(private readonly images: WebImageService) {}

  // path-to-regexp 8 (the adapter's router) spells an optional segment as a
  // brace group; Nest's old ':filename?' is a parse error.
  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get(':model/:id/:field{/:filename}')
  @ApiOperation({ summary: 'Serve an ir.attachment binary field as an image' })
  async image(
    @Param('model') model: string,
    @Param('id') id: string,
    @Param('field') field: string,
    @Param('filename') filename: string | undefined,
    @Query('access_token') accessToken: string | undefined,
    @Query('unique') unique: string | undefined,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @CurrentUser() user: Record<string, unknown> | null,
    @Res() response: NodeResponse,
  ): Promise<void> {
    return this.respond(
      model,
      id,
      field,
      filename,
      accessToken,
      unique,
      ifNoneMatch,
      user,
      response,
    );
  }

  // Odoo's second route spelling: /web/image?model=...&id=...&field=... with
  // model 'ir.attachment', field 'raw' and id None as defaults
  // (addons/web/controllers/binary.py content_image).
  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get()
  @ApiOperation({ summary: 'Serve an ir.attachment binary field as an image (query form)' })
  async imageByQuery(
    @Query('model') model: string | undefined,
    @Query('id') id: string | undefined,
    @Query('field') field: string | undefined,
    @Query('filename') filename: string | undefined,
    @Query('access_token') accessToken: string | undefined,
    @Query('unique') unique: string | undefined,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @CurrentUser() user: Record<string, unknown> | null,
    @Res() response: NodeResponse,
  ): Promise<void> {
    return this.respond(
      model ?? 'ir.attachment',
      id ?? '',
      field ?? 'raw',
      filename,
      accessToken,
      unique,
      ifNoneMatch,
      user,
      response,
    );
  }

  private async respond(
    model: string,
    id: string,
    field: string,
    filename: string | undefined,
    accessToken: string | undefined,
    unique: string | undefined,
    ifNoneMatch: string | undefined,
    user: Record<string, unknown> | null,
    response: NodeResponse,
  ): Promise<void> {
    const content = await this.images.resolve({
      model,
      id,
      field,
      filename,
      accessToken,
      unique: unique !== undefined && unique !== '0' && unique !== 'false',
      hasSession: user !== null,
    });
    const etag = content.headers.ETag;
    if (etag !== undefined && ifNoneMatch === etag) {
      // A 304 repeats the validator and carries no body.
      response.status(304).set('ETag', etag).end();
      return;
    }
    response.status(200);
    for (const [name, value] of Object.entries(content.headers)) {
      response.set(name, value);
    }
    response.send(content.bytes);
  }
}
