import { describe, expect, test } from 'bun:test';

import {
  MASS_MAILING_MODEL,
  MASS_MAILING_MODULE_XML_ID,
  buildMailTemplateContext,
  findMailingElement,
  getMailingElementPatch,
} from '../index';

describe('findMailingElement', () => {
  test('finds by module xml id', () => {
    const els = [{ moduleXmlId: 'other' }, { moduleXmlId: MASS_MAILING_MODULE_XML_ID }];
    expect(findMailingElement(els as any)?.moduleXmlId).toBe(MASS_MAILING_MODULE_XML_ID);
  });
  test('undefined when absent', () => {
    expect(findMailingElement([{ moduleXmlId: 'other' }] as any)).toBeUndefined();
  });
});

describe('buildMailTemplateContext', () => {
  test('forwards default_team_id when present', () => {
    expect(buildMailTemplateContext({ defaultTeamId: 9 })).toEqual({ default_team_id: 9 });
  });
  test('empty when absent', () => {
    expect(buildMailTemplateContext({})).toEqual({});
    expect(buildMailTemplateContext({ defaultTeamId: null })).toEqual({});
  });
});

describe('getMailingElementPatch', () => {
  test('returns status and model', () => {
    expect(getMailingElementPatch()).toEqual({ status: 'installed', model: MASS_MAILING_MODEL });
  });
});
