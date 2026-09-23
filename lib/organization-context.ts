import { hasPermission } from './permissions';
import { getHomeRoute } from './rbac';
import { resolveTenantActivation } from './organization-context/activation';

export type OrganizationAssignmentType =
  | 'tenant-membership'
  | 'department-assignment'
  | 'section-assignment'
  | 'manager-assignment'
  | 'section-head-assignment'
  | 'employee-assignment';

export type EffectiveRole =
  | 'founder'
  | 'admin'
  | 'dept_manager'
  | 'section_manager'
  | 'supervisor'
  | 'employee'
  | 'member';

export interface OrganizationAssignmentSource {
  kind: OrganizationAssignmentType;
  tenantId?: string | null;
  departmentCode?: string | null;
  sectionId?: string | null;
  role?: string | null;
  verified?: boolean;
}

export interface OrganizationContextInput {
  userId?: string | null;
  verifiedTenantId?: string | null;
  verifiedTenantCode?: string | null;
  verifiedRole?: string | null;
  verifiedDepartmentCode?: string | null;
  verifiedSectionId?: string | null;
  email?: string | null;
  appScope?: string | null;
  activeModules?: Array<string | null | undefined>;
  approvedModules?: Array<string | null | undefined>;
  assignmentSources?: OrganizationAssignmentSource[];
  clientTenantId?: string | null;
  clientRole?: string | null;
  clientDepartmentCode?: string | null;
  clientSectionId?: string | null;
  jobTitle?: string | null;
}

export interface OrganizationContext {
  valid: boolean;
  reason?: string;
  userId?: string;
  tenantId?: string;
  tenantCode?: string;
  activation: {
    activeModules: string[];
    valid: boolean;
    source: string;
  };
  assignment: {
    departmentCode?: string;
    sectionId?: string;
    assignmentType?: OrganizationAssignmentType;
    valid: boolean;
    sources: OrganizationAssignmentSource[];
  };
  effectiveRole?: EffectiveRole;
  permissions: string[];
  dataScope: {
    tenantId?: string;
    departmentCode?: string;
    sectionId?: string | null;
    valid: boolean;
  };
  workspace?: string;
  capabilities: string[];
}

function normalizeRole(value?: string | null): EffectiveRole | null {
  const role = String(value ?? '').trim().toLowerCase();
  if (!role) return null;
  if (role === 'founder') return 'founder';
  if (role === 'admin') return 'admin';
  if (role === 'dept_manager') return 'dept_manager';
  if (role === 'section_manager') return 'section_manager';
  if (role === 'supervisor') return 'supervisor';
  if (role === 'employee') return 'employee';
  if (role === 'member') return 'member';
  return null;
}

function normalizeCode(value?: string | null): string | null {
  const code = String(value ?? '').trim();
  return code ? code.toUpperCase() : null;
}

function normalizeSection(value?: string | null): string | null {
  const section = String(value ?? '').trim();
  return section || null;
}

function normalizeAssignmentSources(
  sources: OrganizationAssignmentSource[] | undefined,
  tenantId?: string | null,
): OrganizationAssignmentSource[] {
  if (!Array.isArray(sources) || sources.length === 0) {
    return [];
  }

  return sources.filter((s) => {
    if (!s || typeof s !== 'object') return false;
    if (s.tenantId && tenantId && s.tenantId !== tenantId) return false;
    return true;
  });
}

export function resolveAssignmentForContext(
  input: Pick<OrganizationContextInput, 'assignmentSources' | 'verifiedTenantId'>,
): { departmentCode?: string; sectionId?: string; assignmentType?: OrganizationAssignmentType; valid: boolean; sources: OrganizationAssignmentSource[]; conflicts: string[] } {
  const tenantId = String(input.verifiedTenantId ?? '').trim();
  const sources = normalizeAssignmentSources(input.assignmentSources, tenantId);

  if (!sources.length) {
    return { valid: false, sources: [], conflicts: ['no-assignment-sources'] };
  }

  const departments = sources
    .map((s) => normalizeCode(s.departmentCode))
    .filter((value): value is string => Boolean(value));
  const sections = sources
    .map((s) => normalizeSection(s.sectionId))
    .filter((value): value is string => Boolean(value));

  const departmentValues = [...new Set(departments)];
  const sectionValues = [...new Set(sections)];

  if (departmentValues.length > 1) {
    return { valid: false, sources, conflicts: ['conflicting-department-assignments'] };
  }

  if (sectionValues.length > 1) {
    return { valid: false, sources, conflicts: ['conflicting-section-assignments'] };
  }

  const managerAssignment = sources.some((s) => s.kind === 'manager-assignment');
  const sectionHeadAssignment = sources.some((s) => s.kind === 'section-head-assignment');
  const employeeAssignment = sources.some((s) => s.kind === 'employee-assignment');

  let assignmentType: OrganizationAssignmentType | undefined;
  if (managerAssignment) assignmentType = 'manager-assignment';
  else if (sectionHeadAssignment) assignmentType = 'section-head-assignment';
  else if (employeeAssignment) assignmentType = 'employee-assignment';
  else if (sources.some((s) => s.kind === 'section-assignment')) assignmentType = 'section-assignment';
  else if (sources.some((s) => s.kind === 'department-assignment')) assignmentType = 'department-assignment';
  else if (sources.some((s) => s.kind === 'tenant-membership')) assignmentType = 'tenant-membership';

  if (!assignmentType) {
    return { valid: false, sources, conflicts: ['missing-recognized-assignment-kind'] };
  }

  if (assignmentType === 'tenant-membership') {
    return {
      departmentCode: departmentValues[0],
      sectionId: sectionValues[0],
      assignmentType,
      valid: true,
      sources,
      conflicts: [],
    };
  }

  if (!departmentValues.length && !sectionValues.length) {
    return { valid: false, sources, conflicts: ['missing-assignment-target'] };
  }

  return {
    departmentCode: departmentValues[0],
    sectionId: sectionValues[0],
    assignmentType,
    valid: true,
    sources,
    conflicts: [],
  };
}

export function resolveOrganizationContext(input: OrganizationContextInput): OrganizationContext {
  const verifiedTenantId = String(input.verifiedTenantId ?? '').trim();
  const verifiedTenantCode = normalizeCode(input.verifiedTenantCode);
  const clientTenantId = String(input.clientTenantId ?? '').trim();
  const verifiedRole = normalizeRole(input.verifiedRole);
  const clientRole = normalizeRole(input.clientRole);
  const verifiedDepartmentCode = normalizeCode(input.verifiedDepartmentCode);
  const clientDepartmentCode = normalizeCode(input.clientDepartmentCode);
  const verifiedSectionId = normalizeSection(input.verifiedSectionId);
  const clientSectionId = normalizeSection(input.clientSectionId);

  if (!verifiedTenantId) {
    return {
      valid: false,
      reason: 'missing-verified-tenant',
      activation: { activeModules: [], valid: false, source: 'none' },
      assignment: { valid: false, sources: [], conflicts: ['missing-verified-tenant'] },
      permissions: [],
      dataScope: { valid: false },
      capabilities: [],
    } as OrganizationContext;
  }

  if (clientTenantId && clientTenantId !== verifiedTenantId) {
    return {
      valid: false,
      reason: 'tenant-mismatch',
      tenantId: verifiedTenantId,
      activation: { activeModules: [], valid: false, source: 'none' },
      assignment: { valid: false, sources: [], conflicts: ['tenant-mismatch'] },
      permissions: [],
      dataScope: { valid: false },
      capabilities: [],
    } as OrganizationContext;
  }

  const activation = resolveTenantActivation({
    tenantId: verifiedTenantId,
    tenantModules: input.activeModules ?? [],
    approvedModules: input.approvedModules ?? [],
    conflicts: [],
  });

  if (!activation.valid || !activation.activeModules.length) {
    return {
      valid: false,
      reason: 'inactive-or-unknown-tenant-activation',
      tenantId: verifiedTenantId,
      tenantCode: verifiedTenantCode ?? undefined,
      activation: { activeModules: activation.activeModules, valid: false, source: activation.source },
      assignment: { valid: false, sources: [], conflicts: activation.conflicts },
      permissions: [],
      dataScope: { valid: false },
      capabilities: [],
    } as OrganizationContext;
  }

  if (clientRole && verifiedRole && clientRole !== verifiedRole) {
    return {
      valid: false,
      reason: 'role-mismatch',
      tenantId: verifiedTenantId,
      tenantCode: verifiedTenantCode ?? undefined,
      activation: { activeModules: activation.activeModules, valid: true, source: activation.source },
      assignment: { valid: false, sources: [], conflicts: ['role-mismatch'] },
      permissions: [],
      dataScope: { valid: false },
      capabilities: [],
    } as OrganizationContext;
  }

  if (clientDepartmentCode && verifiedDepartmentCode && clientDepartmentCode !== verifiedDepartmentCode) {
    return {
      valid: false,
      reason: 'department-mismatch',
      tenantId: verifiedTenantId,
      tenantCode: verifiedTenantCode ?? undefined,
      activation: { activeModules: activation.activeModules, valid: true, source: activation.source },
      assignment: { valid: false, sources: [], conflicts: ['department-mismatch'] },
      permissions: [],
      dataScope: { valid: false },
      capabilities: [],
    } as OrganizationContext;
  }

  if (clientSectionId && verifiedSectionId && clientSectionId !== verifiedSectionId) {
    return {
      valid: false,
      reason: 'section-mismatch',
      tenantId: verifiedTenantId,
      tenantCode: verifiedTenantCode ?? undefined,
      activation: { activeModules: activation.activeModules, valid: true, source: activation.source },
      assignment: { valid: false, sources: [], conflicts: ['section-mismatch'] },
      permissions: [],
      dataScope: { valid: false },
      capabilities: [],
    } as OrganizationContext;
  }

  if (!verifiedRole) {
    return {
      valid: false,
      reason: 'missing-verified-role',
      tenantId: verifiedTenantId,
      tenantCode: verifiedTenantCode ?? undefined,
      activation: { activeModules: activation.activeModules, valid: true, source: activation.source },
      assignment: { valid: false, sources: [], conflicts: ['missing-verified-role'] },
      permissions: [],
      dataScope: { valid: false },
      capabilities: [],
    } as OrganizationContext;
  }

  const assignment = resolveAssignmentForContext({
    assignmentSources: input.assignmentSources ?? [
      {
        kind: 'tenant-membership',
        tenantId: verifiedTenantId,
        departmentCode: verifiedDepartmentCode,
        sectionId: verifiedSectionId,
        role: verifiedRole,
        verified: true,
      },
    ],
    verifiedTenantId,
  });

  if (!assignment.valid) {
    return {
      valid: false,
      reason: 'missing-or-conflicting-assignment',
      tenantId: verifiedTenantId,
      tenantCode: verifiedTenantCode ?? undefined,
      activation: { activeModules: activation.activeModules, valid: true, source: activation.source },
      assignment: { valid: false, sources: assignment.sources, conflicts: assignment.conflicts },
      permissions: [],
      dataScope: { valid: false },
      capabilities: [],
    } as OrganizationContext;
  }

  const effectiveRole = verifiedRole as EffectiveRole;
  const permissions = Object.keys(requirePermissionsForRole(effectiveRole, assignment.departmentCode ?? undefined))
    .filter((permission) => hasPermission(effectiveRole, permission as any, assignment.departmentCode ?? undefined));

  const dataScope = {
    tenantId: verifiedTenantId,
    departmentCode: assignment.departmentCode ?? verifiedDepartmentCode ?? undefined,
    sectionId: assignment.sectionId ?? verifiedSectionId ?? null,
    valid: Boolean(verifiedTenantId && (assignment.departmentCode || verifiedDepartmentCode || effectiveRole === 'founder' || effectiveRole === 'admin')),
  };

  const workspace = getHomeRoute(
    effectiveRole,
    assignment.departmentCode ?? verifiedDepartmentCode ?? undefined,
    input.appScope,
  );

  const capabilities = buildCapabilities(effectiveRole, activation.activeModules, assignment.departmentCode ?? verifiedDepartmentCode ?? undefined);

  return {
    valid: true,
    userId: input.userId ?? undefined,
    tenantId: verifiedTenantId,
    tenantCode: verifiedTenantCode ?? undefined,
    activation: {
      activeModules: activation.activeModules,
      valid: activation.valid,
      source: activation.source,
    },
    assignment: {
      departmentCode: assignment.departmentCode ?? verifiedDepartmentCode ?? undefined,
      sectionId: assignment.sectionId ?? verifiedSectionId ?? undefined,
      assignmentType: assignment.assignmentType,
      valid: true,
      sources: assignment.sources,
    },
    effectiveRole,
    permissions,
    dataScope,
    workspace,
    capabilities,
  };
}

function requirePermissionsForRole(role: EffectiveRole, deptCode?: string): Record<string, boolean> {
  const permissionSet: Record<string, boolean> = {
    'workorder.view': role === 'founder' || role === 'admin' || role === 'dept_manager' || role === 'section_manager' || role === 'supervisor' || role === 'employee',
    'corrosion.view': role === 'founder' || role === 'admin' || role === 'dept_manager' || role === 'section_manager' || role === 'supervisor' || role === 'employee',
    'gis.view': role === 'founder' || role === 'admin' || role === 'dept_manager' || role === 'section_manager' || role === 'supervisor' || role === 'employee',
    'reports.view': role === 'founder' || role === 'admin' || role === 'dept_manager' || role === 'section_manager' || role === 'supervisor' || role === 'employee' || role === 'member',
    'user.invite': role === 'founder' || role === 'admin' || role === 'dept_manager',
    'tenant.approve': role === 'founder' || role === 'admin',
    'tenant.manage': role === 'founder' || role === 'admin',
  };

  if (deptCode === 'CORR' && (role === 'supervisor' || role === 'employee')) {
    permissionSet['corrosion.write'] = true;
  }

  return permissionSet;
}

function buildCapabilities(role: EffectiveRole, modules: string[], deptCode?: string): string[] {
  const capabilities = new Set<string>(['dashboard', 'workspace']);
  if (modules.includes('GIS')) capabilities.add('gis');
  if (modules.includes('CORR')) capabilities.add('corrosion');
  if (modules.includes('MAINT')) capabilities.add('maintenance');
  if (role === 'founder' || role === 'admin') capabilities.add('platform-admin');
  if (role === 'dept_manager' || role === 'section_manager') capabilities.add('department-admin');
  if (deptCode) capabilities.add(`dept:${deptCode}`);
  return [...capabilities];
}
