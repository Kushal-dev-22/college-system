import test from 'node:test';
import assert from 'node:assert/strict';
import { getMysqlConfig } from '../src/db-config.js';

const localDatabase = {
  DB_HOST: 'localhost',
  DB_NAME: 'college_system',
  DB_USER: 'college_app',
  DB_PASSWORD: 'test-only',
  DB_PORT: '3306'
};

test('disables public key retrieval by default', () => {
  assert.equal(getMysqlConfig(localDatabase).allowPublicKeyRetrieval, false);
});

test('allows explicit key retrieval for loopback hosts only', () => {
  for (const host of ['localhost', '127.0.0.1', '127.10.2.3', '::1', '[::1]']) {
    assert.equal(getMysqlConfig({ ...localDatabase, DB_HOST: host, DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true' }).allowPublicKeyRetrieval, true);
  }
  assert.throws(
    () => getMysqlConfig({ ...localDatabase, DB_HOST: 'db.example.com', DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true' }),
    /allowed only.*loopback/
  );
});

test('rejects invalid opt-in values without exposing database config', () => {
  assert.throws(
    () => getMysqlConfig({ ...localDatabase, DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'sometimes' }),
    /must be either true or false/
  );
});
