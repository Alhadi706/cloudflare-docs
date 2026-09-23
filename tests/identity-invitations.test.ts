import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.AUTH_SECRET = process.env.AUTH_SECRET || 'identity-invite-test-secret';
process.env.AUTH_STORE_BACKEND = 'json';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'identity-invite-'));
const originalCwd = process.cwd();
process.chdir(tempDir);

const userStore = require('../lib/user-store') as typeof import('../lib/user-store');

test.after(() => {
  process.chdir(originalCwd);
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('invited users receive activation token and no generated password', () => {
  const result = userStore.inviteUser({
    full_name: 'Department Manager',
    email: 'manager@example.test',
    role: 'dept_manager',
    department_code: 'GIS',
    tenant_id: 'tenant-1',
    tenant_code: 'tenant-one',
    invited_by: 'gm@example.test',
    organization_name: 'Tenant One',
  });

  assert.equal(result.user.status, 'invited');
  assert.equal(result.user.hashed_password, undefined);
  assert.equal(result.user.password_salt, undefined);
  assert.equal(result.user.activation_token, result.activation_token);
  assert.ok(result.activation_token.includes('.'));
  assert.ok(result.token_expires > Date.now());
  assert.equal(Object.prototype.hasOwnProperty.call(result, 'temp_password'), false);
});

test('activation password can be stored by token owner', () => {
  const invited = userStore.findByEmail('manager@example.test');
  assert.ok(invited);

  const { hash, salt } = userStore.hashPassword('new-password-1');
  const updated = userStore.updateUser(invited.email, {
    status: 'verified',
    hashed_password: hash,
    password_salt: salt,
    must_change_password: false,
    activation_token: '',
    verified_at: Date.now(),
  });

  assert.equal(updated?.status, 'verified');
  assert.equal(updated?.must_change_password, false);
  assert.equal(updated?.activation_token, '');
  assert.equal(userStore.verifyPassword('new-password-1', updated?.hashed_password || '', updated?.password_salt || ''), true);
});

test('first admin creation uses activation token instead of temporary password', () => {
  const result = userStore.createFirstAdmin({
    full_name: 'General Manager',
    email: 'gm@example.test',
    organization_name: 'Tenant One',
    tenant_id: 'tenant-1',
    tenant_code: 'tenant-one',
    invited_by: 'owner@example.test',
  });

  assert.equal(result.user.status, 'invited');
  assert.equal(result.user.is_first_admin, true);
  assert.equal(result.user.hashed_password, undefined);
  assert.equal(result.user.activation_token, result.activation_token);
  assert.equal(Object.prototype.hasOwnProperty.call(result, 'temp_password'), false);
});