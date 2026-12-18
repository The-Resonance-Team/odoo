import { Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

/** The action the root menu opens: the client-side home (apps) action. */
const HOME_ACTION_ID = 1;

/**
 * The menu tree in Odoo's `load_menus` shape: a dict keyed by menu id, where
 * `root` lists the apps and each app carries its action.
 */
const MENUS = {
  root: { id: 'root', name: 'Odoo', children: [1], appID: null, actionID: null, xmlid: null },
  1: { id: 1, name: 'Apps', children: [], appID: 1, actionID: HOME_ACTION_ID, xmlid: 'menu_apps' },
};

export interface CallKwBody {
  readonly model: string;
  readonly method: string;
  readonly args?: readonly unknown[];
  readonly kwargs?: Readonly<Record<string, unknown>>;
}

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
  @Public()
  @Can.Anyone()
  @Post('webclient/load_menus')
  @ApiOperation({ summary: "The web client's menu tree" })
  loadMenus(): typeof MENUS {
    return MENUS;
  }

  @Public()
  @Can.Anyone()
  @Get('webclient/translations')
  @ApiOperation({ summary: "The web client's translations" })
  translations(): unknown {
    // English only for now: no translated terms, the en_US language
    // parameters the date and number formatting reads.
    return {
      hash: '',
      modules: {},
      multi_lang: false,
      lang_parameters: {
        direction: 'ltr',
        date_format: 'MM/dd/yyyy',
        time_format: 'HH:mm:ss',
        short_time_format: 'HH:mm',
        week_start: 7,
        // Odoo stores grouping as a JSON list of digit counts per group.
        grouping: '[3,0]',
        decimal_point: '.',
        thousands_sep: ',',
      },
    };
  }

  @Public()
  @Can.Anyone()
  @Post('action/load')
  @ApiOperation({ summary: 'Load one action by id' })
  loadAction(@Body() body: { readonly action_id?: number | string }): unknown {
    if (String(body.action_id) !== String(HOME_ACTION_ID)) {
      throw new NotFoundException(`No action ${String(body.action_id)}`);
    }
    return { id: HOME_ACTION_ID, type: 'ir.actions.client', tag: 'home', name: 'Home' };
  }

  @Public()
  @Can.Anyone()
  @Post('dataset/call_kw')
  @ApiOperation({ summary: 'Odoo call_kw dispatcher' })
  callKw(@Body() body: CallKwBody): unknown {
    return dispatch(body);
  }

  @Public()
  @Can.Anyone()
  @Post('dataset/call_kw/:model/:method')
  @ApiOperation({ summary: 'Odoo call_kw dispatcher (url form)' })
  callKwUrl(
    @Param('model') model: string,
    @Param('method') method: string,
    @Body() body: Omit<CallKwBody, 'model' | 'method'>,
  ): unknown {
    return dispatch({ ...body, model, method });
  }
}

/** Routes a model method to the rewrite service that implements it. */
function dispatch(call: CallKwBody): unknown {
  const key = `${call.model}.${call.method}`;
  switch (key) {
    // There is no group model in the rewrite yet: no group grants anything.
    case 'res.users.has_group':
      return false;
    // The session has no company or currency yet.
    case 'res.currency.read':
    case 'res.currency.search_read':
    case 'res.company.read':
    case 'res.company.search_read':
      return [];
    default:
      throw new NotFoundException(`${key} is not exposed by the rewrite API yet`);
  }
}
