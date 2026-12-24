// Odoo 20 source:
// odoo-old/addons/survey_crm/static/src/components/lead_generation_dropdown/crm_lead_gen_element.js
// :1-31 (pinned 67611077d3ee). No Odoo test covers the patch.
import { describe, expect, test } from 'bun:test';

import {
  computeLeadGenerationSurveyContext,
  findSurveyDropdownElement,
  MODULE_STATUS_INSTALLED,
  prepareSurveyLeadGenerationElement,
  SURVEY_MODEL,
  SURVEY_MODULE_XML_ID,
} from '../index';

describe('computeLeadGenerationSurveyContext (crm_lead_gen_element.js:23-27)', () => {
  test('a default team id is forwarded', () => {
    expect(computeLeadGenerationSurveyContext(5)).toEqual({ default_team_id: 5 });
  });

  test('no team id gives an empty context', () => {
    expect(computeLeadGenerationSurveyContext(null)).toEqual({});
    expect(computeLeadGenerationSurveyContext(0)).toEqual({});
  });
});

describe('prepareSurveyLeadGenerationElement (crm_lead_gen_element.js:9-17)', () => {
  const elements = [
    { moduleXmlId: 'base.module_crm', model: 'crm.lead', status: 'installed' },
    { moduleXmlId: SURVEY_MODULE_XML_ID, model: null, status: 'not_installed' },
  ];

  test('it finds the survey module element', () => {
    expect(findSurveyDropdownElement(elements)?.moduleXmlId).toBe(SURVEY_MODULE_XML_ID);
    expect(findSurveyDropdownElement([elements[0]!])).toBeUndefined();
  });

  test('it installs the survey element with its click handler and model', () => {
    const onClick = () => {};
    const prepared = prepareSurveyLeadGenerationElement(elements[1]!, onClick);

    expect(prepared).toEqual({
      moduleXmlId: 'base.module_survey',
      model: SURVEY_MODEL,
      status: MODULE_STATUS_INSTALLED,
      onClick,
    });
  });

  test('the input element is not mutated', () => {
    const element = { moduleXmlId: SURVEY_MODULE_XML_ID, model: null, status: 'not_installed' };
    prepareSurveyLeadGenerationElement(element, () => {});

    expect(element.model).toBeNull();
    expect(element.status).toBe('not_installed');
  });
});
