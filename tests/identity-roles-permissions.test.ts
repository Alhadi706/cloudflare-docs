import test from 'node:test';
import assert from 'node:assert/strict';

import { hasPermission } from '../lib/permissions';
import { canAccessRoute } from '../lib/rbac';
import { toOfficialIdentityRole } from '../lib/identity-roles';

test('official identity roles are aliases over existing stored roles', () => {
  assert.equal(toOfficialIdentityRole('founder'), 'platform_owner');
  assert.equal(toOfficialIdentityRole('admin'), 'general_manager');
  assert.equal(toOfficialIdentityRole('admin', 'IT'), 'it_admin');
  assert.equal(toOfficialIdentityRole('dept_manager'), 'department_manager');
  assert.equal(toOfficialIdentityRole('section_manager'), 'section_head');
});

test('IT admin can manage identity but not business data permissions', () => {
  assert.equal(hasPermission('admin', 'user.invite', 'IT'), true);
  assert.equal(hasPermission('admin', 'tenant.manage', 'IT'), true);
  assert.equal(hasPermission('admin', 'workorder.view', 'IT'), false);
  assert.equal(hasPermission('admin', 'gis.write', 'IT'), false);
});

test('IT admin route access is limited to administrative identity surfaces', () => {
  assert.equal(canAccessRoute('admin', 'IT', '/dashboard/admin-gateway/system/users'), true);
  assert.equal(canAccessRoute('admin', 'IT', '/dashboard/admin-gateway/assets'), false);
  assert.equal(canAccessRoute('admin', 'IT', '/dashboard/gis-sovereignty'), false);
});