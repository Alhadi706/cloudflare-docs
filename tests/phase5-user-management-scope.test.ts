import test from 'node:test';
import assert from 'node:assert/strict';

import { filterUsersForTrustedScope } from '../app/api/dept/members/route';
import { POST as legacyAdminLogin } from '../app/api/auth/admin-login/route';
import type { AuthorizedContext } from '../lib/authorize';
import type { SovereignUser } from '../lib/user-store';
import { hasPermission } from '../lib/permissions';

function auth(overrides: Partial<AuthorizedContext>): AuthorizedContext {
  return {
    tenantId: 'tenant-a',
    tenantCode: 'acme',
    email: 'caller@example.test',
    role: 'employee',
    departmentCode: 'HR',
    sectionId: null,
    organizationContext: {} as AuthorizedContext['organizationContext'],
    dataScope: { tenantId: 'tenant-a', departmentCode: 'HR', sectionId: null, valid: true },
    ...overrides,
  };
}

function user(overrides: Partial<SovereignUser>): SovereignUser {
  const email = overrides.email ?? `${overrides.id ?? 'user'}@example.test`;
  return {
    id: overrides.id ?? email,
    full_name: overrides.full_name ?? 'Phase Five User',
    email,
    tenant_id: overrides.tenant_id ?? 'tenant-a',
    tenant_code: overrides.tenant_code ?? 'acme',
    phone_number: '',
    organization_name: 'ACME',
    status: overrides.status ?? 'verified',
    role: overrides.role ?? 'employee',
    is_founder: overrides.is_founder ?? false,
    department_code: overrides.department_code ?? 'HR',
    section_id: overrides.section_id,
    activation_token: '',
    activation_otp: '',
    otp_expires: 0,
    token_expires: 0,
    otp_attempts: 0,
    resend_count: 0,
    last_resend: 0,
    created_at: 1,
    ...overrides,
  };
}

const users = [
  user({ id: 'hr-manager', email: 'hr-manager@example.test', role: 'dept_manager', department_code: 'HR' }),
  user({ id: 'hr-section-1', email: 'hr-section-1@example.test', role: 'section_manager', department_code: 'HR', section_id: 'hr-1' }),
  user({ id: 'hr-section-2', email: 'hr-section-2@example.test', role: 'employee', department_code: 'HR', section_id: 'hr-2' }),
  user({ id: 'gis-user', email: 'gis-user@example.test', role: 'employee', department_code: 'GIS', section_id: 'gis-1' }),
  user({ id: 'other-tenant', email: 'other@example.test', tenant_id: 'tenant-b', tenant_code: 'other', department_code: 'HR' }),
  user({ id: 'suspended', email: 'suspended@example.test', status: 'suspended', department_code: 'HR' }),
];

test('Phase 5 user management stays inside the trusted tenant', () => {
  const visible = filterUsersForTrustedScope(users, auth({ role: 'admin', departmentCode: 'ADMIN' })).map((u) => u.id);

  assert.deepEqual(visible.sort(), ['gis-user', 'hr-manager', 'hr-section-1', 'hr-section-2']);
  assert.equal(visible.includes('other-tenant'), false);
});

test('Phase 5 IT admin can manage identity but not business data', () => {
  assert.equal(hasPermission('admin', 'user.directory.view', 'IT'), true);
  assert.equal(hasPermission('admin', 'user.invite', 'IT'), true);
  assert.equal(hasPermission('admin', 'employee.directory.view', 'IT'), false);
  assert.equal(hasPermission('admin', 'workorder.view', 'IT'), false);
});

test('Phase 5 department manager cannot manage outside their department', () => {
  const visible = filterUsersForTrustedScope(users, auth({ role: 'dept_manager', departmentCode: 'HR' })).map((u) => u.id);

  assert.deepEqual(visible.sort(), ['hr-manager', 'hr-section-1', 'hr-section-2']);
  assert.equal(visible.includes('gis-user'), false);
});

test('Phase 5 section head cannot see outside their section when section_id exists', () => {
  const visible = filterUsersForTrustedScope(users, auth({ role: 'section_manager', departmentCode: 'HR', sectionId: 'hr-1' })).map((u) => u.id);

  assert.deepEqual(visible, ['hr-section-1']);
});

test('Phase 5 employee remains in their own identity scope', () => {
  const visible = filterUsersForTrustedScope(users, auth({
    email: 'hr-section-2@example.test',
    role: 'employee',
    departmentCode: 'HR',
    sectionId: 'hr-2',
  })).map((u) => u.id);

  assert.deepEqual(visible, ['hr-section-2']);
});

test('Phase 5 legacy admin login is frozen in favor of unified login', async () => {
  const res = await legacyAdminLogin(new Request('http://localhost/api/auth/admin-login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.test', password: 'secret' }),
  }) as never);

  assert.equal(res.status, 410);
  assert.equal((await res.json()).code, 'legacy_admin_login_frozen');
});