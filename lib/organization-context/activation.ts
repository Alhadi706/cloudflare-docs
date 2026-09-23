import { getDepartmentCodesForAppScopes } from '../organization-catalog';

export type KnownModuleCode =
  | 'ADMIN'
  | 'HR'
  | 'FIN'
  | 'PROC'
  | 'MAINT'
  | 'PROJ'
  | 'ASSET'
  | 'GIS'
  | 'IT'
  | 'OPS'
  | 'CORR'
  | 'FLEET'
  | 'LEGAL'
  | 'ENG'
  | 'CTRL'
  | 'INTEL'
  | 'CONT'
  | 'COMM'
  | 'DOC';

export const KNOWN_MODULE_CODES = new Set<KnownModuleCode>([
  'ADMIN',
  'HR',
  'FIN',
  'PROC',
  'MAINT',
  'PROJ',
  'ASSET',
  'GIS',
  'IT',
  'OPS',
  'CORR',
  'FLEET',
  'LEGAL',
  'ENG',
  'CTRL',
  'INTEL',
  'CONT',
  'COMM',
  'DOC',
]);

export type ActivationSource =
  | 'approved'
  | 'tenant'
  | 'intersection'
  | 'none';

export interface ResolvedActivation {
  tenantId: string;
  activeModules: string[];
  source: ActivationSource;
  valid: boolean;
  conflicts: string[];
}

export interface ActivationResolverInput {
  tenantId: string;
  tenantModules?: Array<string | null | undefined>;
  approvedModules?: Array<string | null | undefined>;
  conflicts?: string[];
}

function normalizeModuleCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim().toUpperCase();
  if (!cleaned) return null;
  return KNOWN_MODULE_CODES.has(cleaned as KnownModuleCode) ? cleaned : null;
}

export function normalizeRequestedModules(values: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of values ?? []) {
    const code = normalizeModuleCode(raw);
    if (!code) continue;
    if (!seen.has(code)) {
      seen.add(code);
      result.push(code);
    }
  }

  return result;
}

export function buildActivationCandidates(values: Array<Array<string | null | undefined>>): string[][] {
  return values.map((group) => normalizeRequestedModules(group));
}

export function modulesForAppScope(scope: string | null | undefined): string[] {
  return normalizeRequestedModules(getDepartmentCodesForAppScopes([scope]));
}

export function modulesForAppScopes(scopes: Array<string | null | undefined>): string[] {
  return normalizeRequestedModules(scopes.flatMap((scope) => modulesForAppScope(scope)));
}

export function resolveTenantActivation(input: ActivationResolverInput): ResolvedActivation {
  const tenantId = String(input.tenantId || '').trim();
  const tenantModules = normalizeRequestedModules(input.tenantModules ?? []);
  const approvedModules = normalizeRequestedModules(input.approvedModules ?? []);
  const conflicts = Array.isArray(input.conflicts) ? input.conflicts.filter(Boolean) : [];

  const noTenantModules = tenantModules.length === 0;
  const noApprovedModules = approvedModules.length === 0;

  if (!tenantId) {
    return {
      tenantId: '',
      activeModules: [],
      source: 'none',
      valid: false,
      conflicts: ['missing-tenant-id'],
    };
  }

  if (noApprovedModules && noTenantModules) {
    return {
      tenantId,
      activeModules: [],
      source: 'none',
      valid: false,
      conflicts: conflicts.length ? conflicts : ['empty-activation-state'],
    };
  }

  const chosen = approvedModules.length > 0 ? approvedModules : tenantModules;
  const intersection = approvedModules.length > 0 && tenantModules.length > 0
    ? approvedModules.filter((mod) => tenantModules.includes(mod))
    : chosen;

  const finalList = [...new Set(intersection)];

  if (approvedModules.length > 0 && tenantModules.length > 0 && finalList.length !== approvedModules.length) {
    conflicts.push('activation-mismatch');
  }

  if (conflicts.length > 0 && finalList.length > 0) {
    return {
      tenantId,
      activeModules: finalList,
      source: 'intersection',
      valid: true,
      conflicts,
    };
  }

  return {
    tenantId,
    activeModules: finalList,
    source: approvedModules.length ? 'approved' : 'tenant',
    valid: finalList.length > 0,
    conflicts,
  };
}
