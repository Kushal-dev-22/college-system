import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { createPool, Pool } from 'mysql2/promise';
import { getMysqlConfig } from '../db-config.js';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly pool: Pool;

  constructor() {
    this.pool = createPool({
      ...getMysqlConfig(),
      waitForConnections: true,
      connectionLimit: 10,
      decimalNumbers: true
    });
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
