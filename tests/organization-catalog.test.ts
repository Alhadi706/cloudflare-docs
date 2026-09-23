import test from 'node:test';
import assert from 'node:assert/strict';

import {
  OFFICIAL_DEPARTMENT_CODES,
  getDepartmentCodesForAppScopes,
  getOfficialDepartments,
  getOfficialSections,
  normalizeDepartmentCode,
} from '../lib/organization-catalog';
import { DEPT_DASHBOARD } from '../lib/rbac';

test('official department catalog has unique department codes', () => {
  assert.equal(new Set(OFFICIAL_DEPARTMENT_CODES).size, OFFICIAL_DEPARTMENT_CODES.length);
});

test('official sections are scoped to requested active departments only', () => {
  const departments = getOfficialDepartments(['GIS', 'HR', 'UNKNOWN']);
  const sections = getOfficialSections(['GIS', 'HR', 'UNKNOWN']);

  assert.deepEqual(departments.map((department) => department.code), ['HR', 'GIS']);
  assert.ok(sections.length > 0);
  assert.ok(sections.every((section) => section.department_code === 'GIS' || section.department_code === 'HR'));
});

test('normalizeDepartmentCode accepts official codes only', () => {
  assert.equal(normalizeDepartmentCode(' gis '), 'GIS');
  assert.equal(normalizeDepartmentCode('unknown'), null);
});

test('official department codes are aligned with dashboard routes and app scopes', () => {
  const missingRoutes = OFFICIAL_DEPARTMENT_CODES.filter((code) => !DEPT_DASHBOARD[code]);

  assert.deepEqual(missingRoutes, []);
  assert.deepEqual(getDepartmentCodesForAppScopes(['finance']), ['FIN']);
  assert.deepEqual(getDepartmentCodesForAppScopes(['remote-sensing']), ['GIS', 'ENG']);
});