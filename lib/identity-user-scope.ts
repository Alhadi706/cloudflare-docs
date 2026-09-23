import type { AuthorizedContext } from './authorize';
import type { DepartmentCode, SovereignUser, UserRole } from './user-store';

function isTenantMember(user: SovereignUser, auth: AuthorizedContext): boolean {
  return Boolean(user.tenant_id && user.tenant_id === auth.tenantId);
}

export function isUserVisibleInTrustedScope(user: SovereignUser, auth: AuthorizedContext): boolean {
  if (!isTenantMember(user, auth)) return false;

  const role = auth.role as UserRole;
  const departmentCode = auth.departmentCode as DepartmentCode | null;
  const sectionId = auth.sectionId;

  if (role === 'founder' || role === 'admin') return true;
  if (!departmentCode || user.department_code !== departmentCode) return false;
  if (role === 'dept_manager') return true;
  if (role === 'section_manager') return sectionId ? user.section_id === sectionId : true;

  return user.email.toLowerCase() === auth.email.toLowerCase();
}

export function filterUsersForTrustedScope(users: SovereignUser[], auth: AuthorizedContext): SovereignUser[] {
  return users.filter((user) => isUserVisibleInTrustedScope(user, auth) && user.status !== 'suspended');
}

export function canManageUserInTrustedScope(actor: AuthorizedContext, target: SovereignUser): boolean {
  if (!isTenantMember(target, actor)) return false;
  if (actor.email.toLowerCase() === target.email.toLowerCase()) return false;

  const actorRole = actor.role as UserRole;
  if (actorRole === 'founder') return true;
  if (actorRole === 'admin') return target.role !== 'founder';
  if (actorRole !== 'dept_manager') return false;

  return Boolean(actor.departmentCode && actor.departmentCode === target.department_code);
}