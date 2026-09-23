import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { AUTH_TOKEN_VERSION, makeAuthToken, verifyAuthToken, verifyAuthTokenEdge } from '../lib/auth-tokens';

process.env.AUTH_SECRET = 'phase-3-test-secret-with-sufficient-entropy';

function signClaims(claims: Record<string, unknown>): string {
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signature = crypto.createHmac('sha256', process.env.AUTH_SECRET!).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

test('session tokens carry a current version and expiration accepted by Node and Edge', async () => {
  const token = makeAuthToken('user@example.com', 'employee', {
    tenant_id: 'tenant-a',
    email: 'attacker@example.com',
    role: 'admin',
    exp: Number.MAX_SAFE_INTEGER,
    token_version: 999,
  });

  const nodeClaims = verifyAuthToken(token);
  const edgeClaims = await verifyAuthTokenEdge(token);
  assert.equal(nodeClaims?.token_version, AUTH_TOKEN_VERSION);
  assert.equal(nodeClaims?.email, 'user@example.com');
  assert.equal(nodeClaims?.role, 'employee');
  assert.ok((nodeClaims?.exp ?? 0) > Date.now());
  assert.equal(edgeClaims?.tenant_id, 'tenant-a');
});

test('expired and pre-version session tokens are rejected', async () => {
  const base = { email: 'user@example.com', role: 'employee', iat: Date.now() - 10_000 };
  const expired = signClaims({ ...base, exp: Date.now() - 1, token_version: AUTH_TOKEN_VERSION });
  const old = signClaims({ ...base, exp: Date.now() + 60_000 });

  assert.equal(verifyAuthToken(expired), null);
  assert.equal(verifyAuthToken(old), null);
  assert.equal(await verifyAuthTokenEdge(expired), null);
  assert.equal(await verifyAuthTokenEdge(old), null);
});