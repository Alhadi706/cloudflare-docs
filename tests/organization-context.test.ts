import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveOrganizationContext } from '../lib/organization-context';

const makeAssignment = (kind: string, departmentCode?: string, sectionId?: string) => ({
  kind: kind as any,
  tenantId: 'tenant-123',
  departmentCode,
  sectionId,
  role: 'dept_manager',
  verified: true,
});

test('TEST 1 valid tenant + active module + valid assignment => context resolves successfully', () => {
  const ctx = resolveOrganizationContext({
    userId: 'user-1',
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'dept_manager',
    verifiedDepartmentCode: 'HR',
    verifiedSectionId: 'sect-1',
    activeModules: ['HR', 'FIN'],
    assignmentSources: [makeAssignment('department-assignment', 'HR', 'sect-1')],
  });

  assert.equal(ctx.valid, true);
  assert.equal(ctx.effectiveRole, 'dept_manager');
  assert.deepEqual(ctx.activation.activeModules, ['HR', 'FIN']);
  assert.equal(ctx.assignment.departmentCode, 'HR');
});

test('TEST 2 valid tenant + inactive module => DENY', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'employee',
    verifiedDepartmentCode: 'HR',
    activeModules: [],
    approvedModules: [],
    assignmentSources: [makeAssignment('employee-assignment', 'HR')],
  });

  assert.equal(ctx.valid, false);
  assert.equal(ctx.reason, 'inactive-or-unknown-tenant-activation');
});

test('TEST 3 valid tenant + no assignment => DENY organization-scoped workspace', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'employee',
    verifiedDepartmentCode: 'HR',
    activeModules: ['HR'],
    assignmentSources: [],
  });

  assert.equal(ctx.valid, false);
  assert.equal(ctx.reason, 'missing-or-conflicting-assignment');
});

test('TEST 4 client supplies different department_code => ignored/rejected', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'employee',
    verifiedDepartmentCode: 'HR',
    clientDepartmentCode: 'FIN',
    activeModules: ['HR'],
    assignmentSources: [makeAssignment('employee-assignment', 'HR')],
  });

  assert.equal(ctx.valid, false);
  assert.equal(ctx.reason, 'department-mismatch');
});

test('TEST 5 client supplies different role => ignored/rejected', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'employee',
    clientRole: 'admin',
    verifiedDepartmentCode: 'HR',
    activeModules: ['HR'],
    assignmentSources: [makeAssignment('employee-assignment', 'HR')],
  });

  assert.equal(ctx.valid, false);
  assert.equal(ctx.reason, 'role-mismatch');
});

test('TEST 6 client supplies different tenant ID => ignored/rejected', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    clientTenantId: 'tenant-999',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'employee',
    verifiedDepartmentCode: 'HR',
    activeModules: ['HR'],
    assignmentSources: [makeAssignment('employee-assignment', 'HR')],
  });

  assert.equal(ctx.valid, false);
  assert.equal(ctx.reason, 'tenant-mismatch');
});

test('TEST 7 conflicting assignment sources => DENY', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'employee',
    verifiedDepartmentCode: 'HR',
    activeModules: ['HR'],
    assignmentSources: [
      makeAssignment('department-assignment', 'HR'),
      makeAssignment('department-assignment', 'FIN'),
    ],
  });

  assert.equal(ctx.valid, false);
  assert.equal(ctx.reason, 'missing-or-conflicting-assignment');
});

test('TEST 8 job_title says manager but no approved manager assignment => NOT manager', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'employee',
    verifiedDepartmentCode: 'HR',
    jobTitle: 'Manager',
    activeModules: ['HR'],
    assignmentSources: [makeAssignment('employee-assignment', 'HR')],
  });

  assert.equal(ctx.valid, true);
  assert.equal(ctx.effectiveRole, 'employee');
});

test('TEST 9 valid department manager assignment => manager permissions resolved correctly', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'dept_manager',
    verifiedDepartmentCode: 'HR',
    activeModules: ['HR'],
    assignmentSources: [makeAssignment('manager-assignment', 'HR')],
  });

  assert.equal(ctx.valid, true);
  assert.ok(ctx.permissions.includes('user.invite'));
  assert.ok(ctx.permissions.includes('workorder.view'));
});

test('TEST 10 valid section-head assignment => section scope resolved correctly', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'section_manager',
    verifiedDepartmentCode: 'HR',
    verifiedSectionId: 'sect-9',
    activeModules: ['HR'],
    assignmentSources: [makeAssignment('section-head-assignment', 'HR', 'sect-9')],
  });

  assert.equal(ctx.valid, true);
  assert.equal(ctx.assignment.sectionId, 'sect-9');
  assert.equal(ctx.dataScope.sectionId, 'sect-9');
});

test('TEST 11 employee assignment => employee workspace/capabilities resolved correctly', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'employee',
    verifiedDepartmentCode: 'HR',
    activeModules: ['HR'],
    assignmentSources: [makeAssignment('employee-assignment', 'HR')],
  });

  assert.equal(ctx.valid, true);
  assert.equal(ctx.effectiveRole, 'employee');
  assert.ok(ctx.workspace?.startsWith('/dashboard'));
  assert.ok(ctx.capabilities.includes('dashboard'));
});

test('TEST 12 inactive module + valid role => DENY', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'admin',
    verifiedDepartmentCode: 'HR',
    activeModules: ['GIS'],
    approvedModules: ['HR'],
    assignmentSources: [makeAssignment('manager-assignment', 'HR')],
  });

  assert.equal(ctx.valid, false);
  assert.equal(ctx.reason, 'inactive-or-unknown-tenant-activation');
});

test('TEST 13 cross-tenant assignment => DENY', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'employee',
    verifiedDepartmentCode: 'HR',
    activeModules: ['HR'],
    assignmentSources: [{
      kind: 'employee-assignment',
      tenantId: 'tenant-456',
      departmentCode: 'HR',
      role: 'employee',
      verified: true,
    }],
  });

  assert.equal(ctx.valid, false);
  assert.equal(ctx.reason, 'missing-or-conflicting-assignment');
});

test('TEST 14 appScope says another department => authorization remains unchanged', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'dept_manager',
    verifiedDepartmentCode: 'HR',
    appScope: 'finance',
    activeModules: ['HR'],
    assignmentSources: [makeAssignment('manager-assignment', 'HR')],
  });

  assert.equal(ctx.valid, true);
  assert.equal(ctx.assignment.departmentCode, 'HR');
  assert.equal(ctx.dataScope.departmentCode, 'HR');
});

test('TEST 15 dashboard route manually requested => route does not grant access', () => {
  const ctx = resolveOrganizationContext({
    verifiedTenantId: 'tenant-123',
    verifiedTenantCode: 'ACME',
    verifiedRole: 'employee',
    verifiedDepartmentCode: 'HR',
    appScope: '/dashboard/admin-gateway',
    activeModules: ['HR'],
    assignmentSources: [makeAssignment('employee-assignment', 'HR')],
  });

  assert.equal(ctx.valid, true);
  assert.ok(ctx.workspace && ctx.workspace.startsWith('/dashboard'));
  assert.notEqual(ctx.workspace, '/dashboard/admin-gateway');
});
