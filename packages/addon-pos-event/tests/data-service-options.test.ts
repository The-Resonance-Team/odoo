import { describe, expect, test } from 'bun:test';

import {
  canRemoveEventRegistration,
  canRemoveEventRegistrationAnswer,
  extendPosEventDataServiceOptions,
  POS_EVENT_DYNAMIC_MODELS,
  POS_EVENT_PROHIBITED_AUTO_LOADED_MODELS,
} from '../registration';

// Odoo 20 source: odoo-old/addons/pos_event/static/src/app/models/
// data_service_options.js (pinned 67611077d3ee) :4-28 and its Odoo unit test
// data_service_options.test.js. The base PosOrder canBeRemovedFromIndexedDB
// predicate is point_of_sale and supplied as a flag.

const registrationCondition = (record: unknown): boolean =>
  extendPosEventDataServiceOptions({
    databaseTable: {},
    dynamicModels: [],
    prohibitedAutoLoadedModels: [],
  }).databaseTable['event.registration'].condition(record);

const answerCondition = (record: unknown): boolean =>
  extendPosEventDataServiceOptions({
    databaseTable: {},
    dynamicModels: [],
    prohibitedAutoLoadedModels: [],
  }).databaseTable['event.registration.answer'].condition(record);

describe('pos_event data service options (data_service_options.js:4-28)', () => {
  test('merges the event table conditions and model lists with the base', () => {
    const options = extendPosEventDataServiceOptions({
      databaseTable: { 'product.template': { key: 'id', condition: () => true } },
      dynamicModels: ['product.template'],
      prohibitedAutoLoadedModels: ['base.model'],
    });
    expect(options.databaseTable['product.template'].key).toBe('id');
    expect(options.databaseTable['event.registration'].key).toBe('uuid');
    expect(options.databaseTable['event.registration.answer'].key).toBe('uuid');
    expect(options.dynamicModels).toEqual(['product.template', ...POS_EVENT_DYNAMIC_MODELS]);
    expect(options.prohibitedAutoLoadedModels).toEqual([
      'base.model',
      ...POS_EVENT_PROHIBITED_AUTO_LOADED_MODELS,
    ]);
  });

  test('paid unsynced orders keep registrations and answers in IndexedDB (Odoo unit test)', () => {
    const order = { canBeRemovedFromIndexedDB: false };
    expect(registrationCondition({ posOrderLineId: { order } })).toBe(false);
    expect(answerCondition({ registrationId: { posOrderLineId: { order } } })).toBe(false);
  });

  test('synced and cancelled orders can be removed (Odoo unit test)', () => {
    const order = { canBeRemovedFromIndexedDB: true };
    expect(registrationCondition({ posOrderLineId: { order } })).toBe(true);
    expect(answerCondition({ registrationId: { posOrderLineId: { order } } })).toBe(true);
  });

  test('records without a pos line or registration are removable', () => {
    expect(registrationCondition({})).toBe(true);
    expect(registrationCondition({ posOrderLineId: null })).toBe(true);
    expect(answerCondition({})).toBe(true);
    expect(answerCondition({ registrationId: null })).toBe(true);
    expect(registrationCondition({ posOrderLineId: { order: {} } })).toBe(false);
  });

  test('direct predicates match the conditions', () => {
    const order = { canBeRemovedFromIndexedDB: true };
    expect(canRemoveEventRegistration({ posOrderLineId: { order } })).toBe(true);
    expect(
      canRemoveEventRegistrationAnswer({ registrationId: { posOrderLineId: { order } } }),
    ).toBe(true);
  });
});
