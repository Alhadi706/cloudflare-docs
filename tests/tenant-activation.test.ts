import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizeRequestedModules,
  resolveTenantActivation,
  buildActivationCandidates,
  modulesForAppScopes,
} from '../lib/organization-context/activation';
import { resolveOrganizationContext } from '../lib/organization-context';

test('normalizeRequestedModules keeps only known, unique module codes', () => {
  const result = normalizeRequestedModules([' gis ', 'gis', 'corr', 'HR', 'hr', null as any, 'unknown']);
  assert.deepEqual(result, ['GIS', 'CORR', 'HR']);
});

test('resolveTenantActivation fails closed when activation state is empty', () => {
  const result = resolveTenantActivation({
    tenantId: 'tenant-empty',
    tenantModules: [],
    approvedModules: [],
    conflicts: ['tenant-record empty', 'approved-request empty'],
  });

  assert.equal(result.valid, false);
  assert.deepEqual(result.activeModules, []);
  assert.equal(result.source, 'none');
});

test('resolveTenantActivation keeps the narrow intersection between disagreement sources', () => {
  const result = resolveTenantActivation({
    tenantId: 'tenant-conflict',
    tenantModules: ['GIS', 'CORR'],
    approvedModules: ['CORR'],
    conflicts: ['tenant-record differs from approval'],
  });

  assert.deepEqual(result.activeModules, ['CORR']);
  assert.equal(result.valid, true);
  assert.equal(result.source, 'intersection');
});

test('buildActivationCandidates normalizes alias values and removes duplicates', () => {
  const candidates = buildActivationCandidates([
    ['gis', 'GIS', 'maintenance', 'MAINT'],
    ['corr', 'CORR'],
  ]);

  assert.deepEqual(candidates, [
    ['GIS', 'MAINT'],
    ['CORR'],
  ]);
});

test('modulesForAppScopes maps active tenant links to department module codes', () => {
  assert.deepEqual(modulesForAppScopes(['remote-sensing', 'maintenance', 'remote-sensing']), [
    'GIS',
    'ENG',
    'MAINT',
    'PROJ',
    'OPS',
    'CTRL',
  ]);
});

test('resolveOrganizationContext allows tenant-level admin without department assignment', () => {
  const context = resolveOrganizationContext({
    verifiedTenantId: 'tenant-admin',
    verifiedRole: 'admin',
    activeModules: ['GIS', 'HR'],
    assignmentSources: [{
      kind: 'tenant-membership',
      tenantId: 'tenant-admin',
      role: 'admin',
      verified: true,
    }],
  });

  assert.equal(context.valid, true);
  assert.equal(context.dataScope.valid, true);
  assert.deepEqual(context.activation.activeModules, ['GIS', 'HR']);
});
