import test from 'node:test';
import assert from 'node:assert/strict';

import { NextResponse } from 'next/server';
import { authorize } from '../lib/authorize';

function requestFor(overrides: Record<string, string> = {}): Request {
  return new Request('http://localhost/api/sensitive', {
    headers: {
      'x-verified-tenant-id': 'tenant-a',
      'x-verified-tenant-code': 'ACME',
      'x-verified-role': 'section_manager',
      'x-verified-dept-code': 'HR',
      'x-verified-section-id': 'section-1',
      'x-verified-active-modules': 'HR',
      ...overrides,
    },
  });
}

test('authorize returns the complete trusted organization context', () => {
  const auth = authorize(requestFor(), 'workorder.view');

  assert.equal(auth instanceof NextResponse, false);
  if (auth instanceof NextResponse) return;
  assert.equal(auth.organizationContext.valid, true);
  assert.deepEqual(auth.dataScope, {
    tenantId: 'tenant-a',
    departmentCode: 'HR',
    sectionId: 'section-1',
    valid: true,
  });
});

for (const [name, dataScope] of [
  ['tenant A cannot access tenant B', { tenantId: 'tenant-b' }],
  ['department A cannot access department B', { departmentCode: 'FIN' }],
  ['section 1 cannot access section 2', { sectionId: 'section-2' }],
] as const) {
  test(name, async () => {
    const auth = authorize(requestFor(), 'workorder.view', { dataScope });

    assert.equal(auth instanceof NextResponse, true);
    assert.equal((auth as NextResponse).status, 403);
    assert.equal((await (auth as NextResponse).json()).code, 'organization_scope_forbidden');
  });
}

test('client-supplied scope headers cannot replace trusted scope', () => {
  const auth = authorize(requestFor({
    'x-tenant-id': 'tenant-b',
    'x-department-code': 'FIN',
    'x-section-id': 'section-2',
  }), 'workorder.view');

  assert.equal(auth instanceof NextResponse, false);
  if (auth instanceof NextResponse) return;
  assert.equal(auth.dataScope.tenantId, 'tenant-a');
  assert.equal(auth.dataScope.departmentCode, 'HR');
  assert.equal(auth.dataScope.sectionId, 'section-1');
});

test('IT admin can manage identity but cannot read business data', () => {
  const req = requestFor({
    'x-verified-role': 'admin',
    'x-verified-dept-code': 'IT',
    'x-verified-section-id': '',
    'x-verified-active-modules': 'IT',
  });

  assert.equal(authorize(req, 'user.review') instanceof NextResponse, false);
  assert.equal(authorize(req, 'employee.directory.view') instanceof NextResponse, true);
  const businessAuth = authorize(req, 'workorder.view');
  assert.equal(businessAuth instanceof NextResponse, true);
  assert.equal((businessAuth as NextResponse).status, 403);
});

test('HR department manager can read the tenant-scoped employee directory', () => {
  const req = requestFor({
    'x-verified-role': 'dept_manager',
    'x-verified-section-id': '',
  });

  const auth = authorize(req, 'employee.directory.view');
  assert.equal(auth instanceof NextResponse, false);
  if (auth instanceof NextResponse) return;
  assert.equal(auth.dataScope.tenantId, 'tenant-a');
  assert.equal(auth.dataScope.departmentCode, 'HR');
});