import { Controller, Get } from '@nestjs/common';
import { Public } from '../common/auth/decorators/public.decorator';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  check(): Promise<{ status: 'ok'; database: 'up' }> {
    return this.healthService.check();
  }
}
