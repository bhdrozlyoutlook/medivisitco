import { HealthController } from '../src/health/health.controller';
import { HealthService } from '../src/health/health.service';

describe('HealthController', () => {
  it('returns the service health result', async () => {
    const healthService = {
      check: jest.fn().mockResolvedValue({ status: 'ok', database: 'up' }),
    } as unknown as HealthService;
    const controller = new HealthController(healthService);

    await expect(controller.check()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });
  });
});
