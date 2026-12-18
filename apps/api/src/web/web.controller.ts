import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { WebService } from './web.service';

import type { CallKwBody } from './web.types';

/**
 * The web client bootstrap endpoints of the rewrite: the minimum Odoo's
 * webclient needs to mount (menus, the home action, and a first ORM surface).
 *
 * They are public for now: the anonymous session has no company, currency or
 * groups yet, so the data they would be filtered by does not exist. The
 * dispatcher answers the calls the webclient makes at boot and fails loudly
 * for the rest instead of leaving the client in its connection-retry loop.
 */
@ApiTags('web')
@Controller('web')
export class WebController {
  constructor(private readonly web: WebService) {}

  @Public()
  @Can.Anyone()
  @Post('webclient/load_menus')
  @ApiOperation({ summary: "The web client's menu tree" })
  loadMenus() {
    return this.web.loadMenus();
  }

  @Public()
  @Can.Anyone()
  @Get('webclient/translations')
  @ApiOperation({ summary: "The web client's translations" })
  translations() {
    return this.web.translations();
  }

  @Public()
  @Can.Anyone()
  @Post('action/load')
  @ApiOperation({ summary: 'Load one action by id' })
  loadAction(@Body() body: { readonly action_id?: number | string }) {
    return this.web.loadAction(body.action_id ?? '');
  }

  @Public()
  @Can.Anyone()
  @Post('dataset/call_kw')
  @ApiOperation({ summary: 'Odoo call_kw dispatcher' })
  callKw(@Body() body: CallKwBody) {
    return this.web.callKw(body);
  }

  @Public()
  @Can.Anyone()
  @Post('dataset/call_kw/:model/:method')
  @ApiOperation({ summary: 'Odoo call_kw dispatcher (url form)' })
  callKwUrl(
    @Param('model') model: string,
    @Param('method') method: string,
    @Body() body: Omit<CallKwBody, 'model' | 'method'>,
  ) {
    return this.web.callKw({ ...body, model, method });
  }
}
