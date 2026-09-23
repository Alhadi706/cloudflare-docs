import type { UserRole } from './user-store';

export type OfficialIdentityRole =
  | 'platform_owner'
  | 'general_manager'
  | 'it_admin'
  | 'department_manager'
  | 'section_head'
  | 'employee';

export function toOfficialIdentityRole(role: string, departmentCode?: string | null): OfficialIdentityRole {
  if (role === 'founder') return 'platform_owner';
  if (role === 'admin' && departmentCode === 'IT') return 'it_admin';
  if (role === 'admin') return 'general_manager';
  if (role === 'dept_manager') return 'department_manager';
  if (role === 'section_manager') return 'section_head';
  return 'employee';
}

export function fromOfficialIdentityRole(role: OfficialIdentityRole): UserRole {
  switch (role) {
    case 'platform_owner': return 'founder';
    case 'general_manager': return 'admin';
    case 'it_admin': return 'admin';
    case 'department_manager': return 'dept_manager';
    case 'section_head': return 'section_manager';
    case 'employee': return 'employee';
  }
}

export function isItAdmin(role: string, departmentCode?: string | null): boolean {
  return role === 'admin' && departmentCode === 'IT';
}