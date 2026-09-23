import test from 'node:test';
import assert from 'node:assert/strict';

import { POST } from '../app/api/auth/login-credentials/route';
import { verifyAuthToken } from '../lib/auth-tokens';
import { pgPool } from '../lib/db-pg';
import { hashPassword } from '../lib/user-store';

process.env.AUTH_SECRET = 'phase-4-test-secret-with-sufficient-entropy';

type TenantFixture = {
  id: string;
  code: string;
  name: string;
  status: string;
};

type UserFixture = {
  id: string;
  email: string;
  username: string | null;
  role: string;
  status: string;
  full_name: string;
  hashed_password: string;
  password_salt: string;
  must_change_password: boolean;
  tenant_id: string;
  tenant_code: string;
  organization_name: string;
  department_code: string | null;
  section_id: string | null;
  section_code: string | null;
  is_founder: boolean;
  onboarding_complete: boolean;
};

const password = 'CorrectHorseBatteryStaple1';
const credentials = hashPassword(password);
const activeTenant = { id: 'tenant-active', code: 'acme', name: 'ACME', status: 'active' };
const otherTenant = { id: 'tenant-other', code: 'other', name: 'Other', status: 'active' };
const suspendedTenant = { id: 'tenant-suspended', code: 'paused', name: 'Paused', status: 'suspended' };

function user(overrides: Partial<UserFixture>): UserFixture {
  const email = overrides.email ?? `${overrides.id ?? 'user'}@example.test`;
  return {
    id: overrides.id ?? email,
    email,
    username: overrides.username ?? email,
    role: overrides.role ?? 'employee',
    status: overrides.status ?? 'verified',
    full_name: overrides.full_name ?? 'Phase Four User',
    hashed_password: overrides.hashed_password ?? credentials.hash,
    password_salt: overrides.password_salt ?? credentials.salt,
    must_change_password: overrides.must_change_password ?? false,
    tenant_id: overrides.tenant_id ?? activeTenant.id,
    tenant_code: overrides.tenant_code ?? activeTenant.code,
    organization_name: overrides.organization_name ?? activeTenant.name,
    department_code: overrides.department_code ?? 'HR',
    section_id: overrides.section_id ?? null,
    section_code: overrides.section_code ?? null,
    is_founder: overrides.is_founder ?? false,
    onboarding_complete: overrides.onboarding_complete ?? true,
  };
}

function installAuthMock(tenants: TenantFixture[], users: UserFixture[]) {
  const originalQuery = pgPool.query.bind(pgPool);
  const calls: string[] = [];

  (pgPool as unknown as { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }> }).query = async (sql, params = []) => {
    calls.push(sql);
    if (sql.includes('FROM auth_tenants WHERE LOWER(code)')) {
      const code = String(params[0] ?? '').toLowerCase();
      return { rows: tenants.filter((tenant) => tenant.code.toLowerCase() === code).slice(0, 1) };
    }

    if (sql.includes('FROM   auth_users')) {
      const identity = String(params[0] ?? '').toLowerCase();
      const tenantId = String(params[1] ?? '');
      return {
        rows: users.filter((candidate) => (
          candidate.tenant_id === tenantId &&
          (candidate.email.toLowerCase() === identity || candidate.username?.toLowerCase() === identity)
        )).slice(0, 1),
      };
    }

    if (sql.startsWith('UPDATE auth_users SET last_login=')) {
      return { rows: [] };
    }

    throw new Error(`Unexpected query: ${sql}`);
  };

  return {
    calls,
    restore: () => { (pgPool as unknown as { query: typeof originalQuery }).query = originalQuery; },
  };
}

async function login(body: Record<string, unknown>) {
  return POST(new Request('http://localhost/api/auth/login-credentials', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': crypto.randomUUID() },
    body: JSON.stringify(body),
  }) as never);
}

test('Phase 4 unified login issues verified tenant-scoped sessions for each role', async (t) => {
  const fixtures = [
    {
      label: 'general_manager',
      input: user({ id: 'gm', email: 'gm@example.test', role: 'admin', department_code: 'ADMIN' }),
      homeRoute: '/dashboard/gm-office',
    },
    {
      label: 'it_admin',
      input: user({ id: 'it', email: 'it@example.test', role: 'admin', department_code: 'IT' }),
      homeRoute: '/dashboard/admin-gateway/system',
    },
    {
      label: 'department_manager',
      input: user({ id: 'dept', email: 'dept@example.test', role: 'dept_manager', department_code: 'CORR' }),
      homeRoute: '/dashboard/admin-gateway/corrosion/manager',
    },
    {
      label: 'section_head',
      input: user({ id: 'section', email: 'section@example.test', role: 'section_manager', department_code: 'GIS', section_id: 'gis-section-1' }),
      homeRoute: '/dashboard/gis-sovereignty',
    },
    {
      label: 'employee',
      input: user({ id: 'employee', email: 'employee@example.test', role: 'employee', department_code: 'CORR', section_id: 'corr-section-1' }),
      homeRoute: '/dashboard/admin-gateway/corrosion',
    },
  ];

  const mock = installAuthMock([activeTenant], fixtures.map((fixture) => fixture.input));
  try {
    for (const fixture of fixtures) {
      await t.test(fixture.label, async () => {
        const res = await login({ tenant_code: activeTenant.code, username: fixture.input.email, password });
        assert.equal(res.status, 200);
        const body = await res.json();
        const claims = verifyAuthToken(body.token);

        assert.equal(body.home_route, fixture.homeRoute);
        assert.equal(body.tenant_id, activeTenant.id);
        assert.equal(body.tenant_code, activeTenant.code);
        assert.equal(body.role, fixture.input.role);
        assert.equal(body.department_code, fixture.input.department_code);
        assert.equal(body.section_id, fixture.input.section_id);
        assert.equal(body.token_version, claims?.token_version);
        assert.equal(body.exp, claims?.exp);
        assert.equal(claims?.tenant_id, activeTenant.id);
        assert.equal(claims?.tenant_code, activeTenant.code);
        assert.equal(claims?.role, fixture.input.role);
        assert.equal(claims?.department_code, fixture.input.department_code);
        assert.equal(claims?.section_id ?? null, fixture.input.section_id);
      });
    }
  } finally {
    mock.restore();
  }
});

test('Phase 4 unified login rejects wrong or unsafe tenant/user states without fallback', async () => {
  const sameEmail = 'same-user@example.test';
  const fixtures = [
    user({ id: 'tenant-a-user', email: sameEmail, tenant_id: activeTenant.id, tenant_code: activeTenant.code }),
    user({ id: 'tenant-b-user', email: sameEmail, tenant_id: otherTenant.id, tenant_code: otherTenant.code }),
    user({ id: 'invited-user', email: 'invited@example.test', status: 'invited' }),
    user({ id: 'suspended-user', email: 'suspended@example.test', status: 'suspended' }),
    user({ id: 'must-change-user', email: 'must-change@example.test', must_change_password: true }),
    user({ id: 'paused-tenant-user', email: 'paused@example.test', tenant_id: suspendedTenant.id, tenant_code: suspendedTenant.code }),
  ];

  const mock = installAuthMock([activeTenant, otherTenant, suspendedTenant], fixtures);
  try {
    const wrongCode = await login({ tenant_code: 'missing', username: sameEmail, password });
    assert.equal(wrongCode.status, 401);
    assert.equal((await wrongCode.json()).detail, 'اسم المستخدم أو كلمة المرور غير صحيحة');

    const clientTenantIgnored = await login({ tenant_code: activeTenant.code, tenant_id: otherTenant.id, username: sameEmail, password });
    assert.equal(clientTenantIgnored.status, 200);
    const trustedBody = await clientTenantIgnored.json();
    const trustedClaims = verifyAuthToken(trustedBody.token);
    assert.equal(trustedBody.tenant_id, activeTenant.id);
    assert.equal(trustedClaims?.tenant_id, activeTenant.id);

    for (const email of ['invited@example.test', 'suspended@example.test']) {
      const res = await login({ tenant_code: activeTenant.code, username: email, password });
      assert.equal(res.status, 401);
      assert.equal((await res.json()).detail, 'اسم المستخدم أو كلمة المرور غير صحيحة');
    }

    const suspendedTenantRes = await login({ tenant_code: suspendedTenant.code, username: 'paused@example.test', password });
    assert.equal(suspendedTenantRes.status, 401);
    assert.equal((await suspendedTenantRes.json()).detail, 'اسم المستخدم أو كلمة المرور غير صحيحة');

    const mustChange = await login({ tenant_code: activeTenant.code, username: 'must-change@example.test', password });
    assert.equal(mustChange.status, 403);
    assert.equal((await mustChange.json()).next_step, '/activate');

    assert.equal(mock.calls.some((sql) => sql.includes('WHERE (LOWER(username) = $1 OR LOWER(email) = $1) LIMIT 1')), false);
  } finally {
    mock.restore();
  }
});