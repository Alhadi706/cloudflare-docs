import { getTenantById } from '@/lib/tenant-store';

export type ModuleGate = 'GIS' | 'CORROSION' | 'MAINTENANCE';

const ALIAS_MAP: Record<ModuleGate, string[]> = {
  GIS: [
    'gis',
    'geospatial',
    'geography',
    'spatial',
    'map',
    'mapping',
    'engineering',
    'جغرافية',
    'الهندسية',
    'هندسية',
    'السيادةالجغرافية',
  ],
  CORROSION: [
    'corr',
    'corrosion',
    'cp',
    'cathodicprotection',
    'تآكل',
    'التآكل',
    'حمايةكاثودية',
  ],
  MAINTENANCE: [
    'maint',
    'maintenance',
    'operationsmaintenance',
    'operations',
    'ops',
    'صيانة',
    'الصيانة',
    'تشغيل',
    'العمليات',
  ],
};

function normalizeValue(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function hasAnyAlias(enabled: Set<string>, gate: ModuleGate): boolean {
  const aliases = ALIAS_MAP[gate] || [];
  for (const alias of aliases) {
    if (enabled.has(normalizeValue(alias))) {
      return true;
    }
  }
  return false;
}

/**
 * Fail-closed behavior:
 * - Unknown tenant record: deny
 * - Empty enabled_departments: deny
 * - Unknown module alias: deny
 * - No explicit activation: deny
 */
export function isTenantAllowedForModule(tenantId: string, gate: ModuleGate): boolean {
  const tenant = getTenantById(tenantId);
  if (!tenant) return false;

  const values = Array.isArray(tenant.enabled_departments)
    ? tenant.enabled_departments.map(normalizeValue).filter(Boolean)
    : [];

  if (values.length === 0) return false;

  const enabled = new Set(values);

  if (gate === 'GIS' && (enabled.has('gis') || hasAnyAlias(enabled, 'GIS'))) return true;
  if (gate === 'CORROSION' && (enabled.has('corr') || enabled.has('corrosion') || enabled.has('maint') || enabled.has('maintenance') || hasAnyAlias(enabled, 'CORROSION'))) return true;
  if (gate === 'MAINTENANCE' && (enabled.has('maint') || enabled.has('maintenance') || hasAnyAlias(enabled, 'MAINTENANCE'))) return true;

  return false;
}
