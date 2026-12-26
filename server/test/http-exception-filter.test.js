import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { HttpExceptionFilter } from '../dist/common/http-exception.filter.js';

function filterResponse(exception) {
  const result = {};
  const response = {
    status(status) {
      result.status = status;
      return this;
    },
    json(body) {
      result.body = body;
      return body;
    }
  };
  const host = { switchToHttp: () => ({ getResponse: () => response }) };
  new HttpExceptionFilter().catch(exception, host);
  return result;
}

test('serializes Nest authorization exceptions using the frontend error shape', () => {
  assert.deepEqual(filterResponse(new UnauthorizedException('Please sign in to continue.')), {
    status: 401,
    body: { error: 'Please sign in to continue.' }
  });
});

test('preserves application validation errors in the frontend error shape', () => {
  assert.deepEqual(filterResponse(new BadRequestException({ error: 'Enter a username and password.' })), {
    status: 400,
    body: { error: 'Enter a username and password.' }
  });
});

test('maps database errors to safe actionable responses', () => {
  assert.deepEqual(filterResponse({ code: 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED' }), {
    status: 503,
    body: {
      error: 'MySQL requested RSA key retrieval for authentication. For a loopback-only local database, set DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true in server/.env; for remote databases, use TLS or a trusted server public key instead.'
    }
  });
});
