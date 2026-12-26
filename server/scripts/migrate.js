import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createConnection } from 'mysql2/promise';
import { getMysqlConfig } from '../src/db-config.js';
import { upgradeSemesterSubjectIds } from '../src/schema-upgrades.js';
import 'dotenv/config';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = getMysqlConfig();
const connection = await createConnection(config);

try {
  const schema = await fs.readFile(path.resolve(here, '../db/schema.sql'), 'utf8');
  for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
    await connection.query(statement);
  }
  await upgradeSemesterSubjectIds(connection);
  console.log(`Database schema is ready in "${config.database}".`);
} finally {
  await connection.end();
}
