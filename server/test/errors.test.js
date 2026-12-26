import test from 'node:test';
import assert from 'node:assert/strict';
import { describeServerError } from '../src/errors.js';

test('reports actionable MySQL connection and schema setup errors', () => {
  assert.deepEqual(describeServerError({ code: 'ECONNREFUSED' }), {
    status: 503,
    message: 'Cannot connect to MySQL. Check that it is running and verify DB_HOST and DB_PORT in server/.env.'
  });
  assert.match(describeServerError({ code: 'ER_NO_SUCH_TABLE' }).message, /npm run db:migrate/);
  assert.match(describeServerError({ code: 'ER_BAD_DB_ERROR' }).message, /database does not exist/);
  const publicKeyFailure = describeServerError({ code: 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED' });
  assert.equal(publicKeyFailure.status, 503);
  assert.match(publicKeyFailure.message, /DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true/);
  assert.match(publicKeyFailure.message, /TLS or a trusted server public key/);
});

test('does not expose MySQL credentials in account errors', () => {
  const failure = describeServerError({ code: 'ER_ACCESS_DENIED_ERROR', password: 'secret' });
  assert.equal(failure.status, 503);
  assert.match(failure.message, /DB_USER, DB_PASSWORD/);
  assert.equal(failure.message.includes('secret'), false);
});

test('keeps unexpected server failures generic', () => {
  assert.deepEqual(describeServerError({ code: 'SOME_INTERNAL_ERROR', message: 'private detail' }), {
    status: 500,
    message: 'The server could not complete the request.'
  });
});
