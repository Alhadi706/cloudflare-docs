import test from 'node:test';
import assert from 'node:assert/strict';

import { NextRequest } from 'next/server';
import { middleware } from '../middleware';
import { makeAuthToken } from '../lib/auth-tokens';

process.env.AUTH_SECRET = 'phase-3-test-secret-with-sufficient-entropy';

function signedToken(): string {
  return makeAuthToken('user@example.com', 'section_manager', {
    tenant_id: 'tenant-a',
    tenant_code: 'ACME',
    department_code: 'HR',
    section_id: 'section-1',
    active_modules: ['HR'],
  });
}

test('untrusted verified-looking headers do not authenticate an API request', async () => {
  const req = new NextRequest('http://localhost/api/org/employees', {
    headers: { 'x-verified-tenant-id': 'tenant-b', 'x-verified-role': 'admin' },
  });

  const response = await middleware(req);
  assert.equal(response.status, 401);
});

test('an invalid bearer token cannot fall back to a valid session cookie', async () => {
  const req = new NextRequest('http://localhost/api/org/employees', {
    headers: {
      authorization: 'Bearer forged.payload',
      cookie: `auth_session=${signedToken()}`,
    },
  });

  const response = await middleware(req);
  assert.equal(response.status, 401);
});

test('signed claims overwrite client-supplied organization scope headers', async () => {
  const req = new NextRequest('http://localhost/api/org/employees', {
    headers: {
      authorization: `Bearer ${signedToken()}`,
      'x-verified-tenant-id': 'tenant-b',
      'x-verified-dept-code': 'FIN',
      'x-verified-section-id': 'section-2',
      'x-verified-active-modules': 'FIN',
    },
  });

  const response = await middleware(req);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-middleware-request-x-verified-tenant-id'), 'tenant-a');
  assert.equal(response.headers.get('x-middleware-request-x-verified-dept-code'), 'HR');
  assert.equal(response.headers.get('x-middleware-request-x-verified-section-id'), 'section-1');
  assert.equal(response.headers.get('x-middleware-request-x-verified-active-modules'), 'HR');
});