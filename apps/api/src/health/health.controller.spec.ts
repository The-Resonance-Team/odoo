import { Test } from '@nestjs/testing';
import { HealthCheckService, type HealthCheckResult } from '@nestjs/terminus';
import { beforeEach, describe, expect, test } from 'bun:test';
import { DatabaseHealthIndicator } from './database.health';
import { HealthController } from './health.controller';

const healthy: HealthCheckResult = {
  status: 'ok',
  info: {},
  error: {},
  details: {},
};

/**
 * No-database unit seam: the controller only orchestrates Terminus. The
 * mocked HealthCheckService records which indicators each handler submits,
 * and the mocked indicator records whether it was ever asked to run.
 */
describe('HealthController', () => {
  let controller: HealthController;
  let submitted: Array<Array<() => unknown>>;
  let databaseKeys: string[];

  beforeEach(async () => {
    submitted = [];
    databaseKeys = [];
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthCheckService,
          useValue: {
            check: async (indicators: Array<() => unknown>) => {
              submitted.push(indicators);
              return healthy;
            },
          },
        },
        {
          provide: DatabaseHealthIndicator,
          useValue: {
            isHealthy: async (key: string) => {
              databaseKeys.push(key);
              return { [key]: { status: 'up' } };
            },
          },
        },
      ],
    }).compile();
    controller = moduleRef.get(HealthController);
  });

  test('live runs no indicators', async () => {
    expect((await controller.live()).status).toBe('ok');
    expect(submitted).toHaveLength(1);
    expect(submitted[0]).toEqual([]);
    expect(databaseKeys).toEqual([]);
  });

  test('ready runs exactly the database indicator', async () => {
    expect((await controller.ready()).status).toBe('ok');
    expect(submitted).toHaveLength(1);
    expect(submitted[0]).toHaveLength(1);
    expect(databaseKeys).toEqual([]);

    await submitted[0][0]();

    expect(databaseKeys).toEqual(['database']);
  });
});
