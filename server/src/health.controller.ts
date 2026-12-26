import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/auth.decorator.js';
import { DatabaseService } from './database/database.service.js';

@Controller('api')
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Public()
  @Get('health')
  async health() {
    await this.database.pool.query('SELECT 1');
    return { status: 'ok' };
  }
}
