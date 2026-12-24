import { describe, expect, test } from 'bun:test';

import {
  APPS_MENU_XMLID,
  buildRequestTemplateContext,
  computeRequestRecipientIds,
  INSTALL_REQUEST_FIELDS,
  installRequestDefaults,
  isHtmlEmpty,
  NOTIFICATION_LIGHT_XMLID,
  REQUEST_TEMPLATE_XMLID,
  SYSTEM_GROUP_XMLID,
  UNINSTALLED_MODULE_DOMAIN,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_install_request/wizard/base_module_install_request.py
//   fields :14-22, _compute_user_ids :24-27, action_send_request values :32-41.
// is_html_empty: odoo-old/odoo/tools/mail.py:532-547.

describe('INSTALL_REQUEST_FIELDS', () => {
  test('lists the wizard fields with the uninstalled module domain', () => {
    expect(INSTALL_REQUEST_FIELDS.map((field) => field.name)).toEqual([
      'module_id',
      'user_id',
      'user_ids',
      'body_html',
      'qweb_template_xmlid',
    ]);
    const moduleField = INSTALL_REQUEST_FIELDS[0];
    expect(moduleField.domain).toEqual(UNINSTALLED_MODULE_DOMAIN);
    expect(moduleField.ondelete).toBe('cascade');
    expect(moduleField.readOnly).toBe(true);
    expect(moduleField.required).toBe(true);
    expect(INSTALL_REQUEST_FIELDS[2].compute).toBe('_compute_user_ids');
  });
});

test('installRequestDefaults uses the acting user and the request template', () => {
  expect(installRequestDefaults(3)).toEqual({
    user_id: 3,
    qweb_template_xmlid: 'base_install_request.mail_installation_request_template',
  });
});

test('the xmlid constants match the addon', () => {
  expect(REQUEST_TEMPLATE_XMLID).toBe('base_install_request.mail_installation_request_template');
  expect(APPS_MENU_XMLID).toBe('base.menu_apps');
  expect(SYSTEM_GROUP_XMLID).toBe('base.group_system');
  expect(NOTIFICATION_LIGHT_XMLID).toBe('mail.mail_notification_light');
});

test('computeRequestRecipientIds sets the Settings group users', () => {
  const users = [5, 2];
  const command = computeRequestRecipientIds(users);
  expect(command).toEqual([6, 0, [5, 2]]);
  expect(command[2]).not.toBe(users);
});

describe('isHtmlEmpty', () => {
  test('empty and formatting-only bodies are empty', () => {
    expect(isHtmlEmpty(null)).toBe(true);
    expect(isHtmlEmpty('')).toBe(true);
    expect(isHtmlEmpty('<p style="margin: 0px;"><br></p>')).toBe(true);
    expect(isHtmlEmpty('<div><span style="font-weight: bold;"> </span></div>')).toBe(true);
    expect(isHtmlEmpty('&nbsp;')).toBe(true);
  });

  test('text and icons are content', () => {
    expect(isHtmlEmpty('<p>Please install CRM</p>')).toBe(false);
    expect(isHtmlEmpty('<span class="fa fa-star"></span>')).toBe(false);
  });
});

describe('buildRequestTemplateContext', () => {
  const base = {
    menuId: 4,
    module: { id: 7, shortdesc: 'CRM' },
    partner: { name: 'Admin' },
    request: { id: 11 },
  };

  test('passes the template values and the show_body decision', () => {
    expect(buildRequestTemplateContext({ ...base, bodyHtml: '<p>Need CRM</p>' })).toEqual({
      body_html: '<p>Need CRM</p>',
      menu_id: 4,
      module_id: { id: 7, shortdesc: 'CRM' },
      partner: { name: 'Admin' },
      request: { id: 11 },
      show_body: true,
    });
  });

  test('an empty body hides the comment block', () => {
    expect(buildRequestTemplateContext({ ...base, bodyHtml: '<p><br></p>' }).show_body).toBe(false);
    expect(buildRequestTemplateContext({ ...base, bodyHtml: null }).show_body).toBe(false);
  });
});
