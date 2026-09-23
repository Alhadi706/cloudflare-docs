/**
 * /api/org/departments
 * GET  → قائمة الإدارات والأقسام مع مدرائها المعينين
 * POST → إنشاء إدارة جديدة
 */
import { NextRequest, NextResponse } from 'next/server';
import { authorize } from '@/lib/authorize';
import { resolveOrganizationContext } from '@/lib/organization-context';
import { modulesForAppScopes } from '@/lib/organization-context/activation';
import { authGetTenantById, authListActiveTenantDepartmentScopes } from '@/lib/auth-store-backend';
import { getOfficialDepartment, getOfficialDepartments, getOfficialSections, normalizeDepartmentCode } from '@/lib/organization-catalog';
import fs from 'fs';
import path from 'path';

const ORG_ROLES_FILE = path.join(process.cwd(), '.data', 'org-roles.json');

function readOrgRoles(tenantId: string): any[] {
  try {
    if (!fs.existsSync(ORG_ROLES_FILE)) return [];
    const roles = JSON.parse(fs.readFileSync(ORG_ROLES_FILE, 'utf8')).roles ?? [];
    return roles.filter((role: any) => role.tenant_id === tenantId);
  } catch { return []; }
}

const DB_CFG = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5433'),
  user: process.env.DB_USER || 'digital',
  password: process.env.DB_PASSWORD || 'DigitalPass2026!',
  database: process.env.DB_NAME || 'digital_employees',
};

export async function GET(req: NextRequest) {
  const auth = authorize(req, 'user.review');
  if (auth instanceof NextResponse) return auth;

  const tenantId = auth.tenantId.trim();
  if (!tenantId) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });

  const [tenant, activeScopes] = await Promise.all([
    authGetTenantById(tenantId),
    authListActiveTenantDepartmentScopes(tenantId),
  ]);
  const activeModules = tenant?.enabled_departments ?? [];
  const approvedModules = modulesForAppScopes(activeScopes);
  const context = resolveOrganizationContext({
    verifiedTenantId: auth.tenantId,
    verifiedTenantCode: auth.tenantCode ?? undefined,
    verifiedRole: auth.role,
    verifiedDepartmentCode: auth.departmentCode ?? undefined,
    verifiedSectionId: req.headers.get('x-verified-section-id') ?? undefined,
    activeModules,
    approvedModules,
    assignmentSources: [{
      kind: auth.role === 'founder' || auth.role === 'admin' ? 'tenant-membership' : 'department-assignment',
      tenantId: auth.tenantId,
      departmentCode: auth.departmentCode ?? undefined,
      sectionId: req.headers.get('x-verified-section-id') || undefined,
      role: auth.role,
      verified: true,
    }],
    clientTenantId: req.headers.get('x-tenant-id') || undefined,
    clientRole: req.nextUrl.searchParams.get('role') || undefined,
    clientDepartmentCode: req.nextUrl.searchParams.get('department_code') || undefined,
    clientSectionId: req.nextUrl.searchParams.get('section_id') || undefined,
  });

  if (!context.valid) {
    return NextResponse.json({ error: 'غير مصرح — سياق المؤسسة غير موثوق', code: 'forbidden' }, { status: 403 });
  }

  const orgRoles = readOrgRoles(auth.tenantId);
  const activeDepartmentCodes = context.activation.activeModules;
  const officialDepartments = getOfficialDepartments(activeDepartmentCodes);
  const officialSections = getOfficialSections(activeDepartmentCodes);

  // Read local sections from org-sections.json
  const ORG_SECTIONS_FILE = path.join(process.cwd(), '.data', 'org-sections.json');
  let localSections: any[] = [];
  try {
    if (fs.existsSync(ORG_SECTIONS_FILE)) {
      const storedSections = JSON.parse(fs.readFileSync(ORG_SECTIONS_FILE, 'utf8')).sections ?? [];
      localSections = storedSections.filter((section: any) => section.tenant_id === auth.tenantId);
    }
  } catch { /* ignore */ }

  let departments: any[] = officialDepartments.map((department) => {
    const mgr = orgRoles.find((r: any) => r.org_role === 'dept_manager' && r.department_code === department.code);
    return {
      id: department.code,
      code: department.code,
      name_ar: department.name_ar,
      name_en: department.name_en,
      category: department.category,
      app_scope: department.app_scope,
      ui_icon: department.ui_icon,
      ui_color: department.ui_color,
      frontend_route: department.frontend_route,
      display_order: department.display_order,
      dept_manager_employee_no: mgr?.employee_no ?? null,
      dept_manager_name: mgr?.full_name ?? null,
      is_active: true,
      source: 'official_catalog',
    };
  });
  let sections: any[] = officialSections.map((section) => {
    const mgr = orgRoles.find((r: any) => r.org_role === 'section_manager' && r.section_id === section.id);
    return {
      id: section.id,
      code: section.code,
      name_ar: section.name_ar,
      name_en: section.name_en,
      department_id: section.department_code,
      department_code: section.department_code,
      section_manager_employee_no: mgr?.employee_no ?? null,
      section_manager_name: mgr?.full_name ?? null,
      is_active: true,
      source: 'official_catalog',
    };
  });

  try {
    const { Pool } = await import('pg');
    const pool = new Pool({ ...DB_CFG, max: 1, idleTimeoutMillis: 3000 });
    try {
      // Departments
      const deptRes = await pool.query(`
        SELECT id::text, code, name_ar, COALESCE(name_ar, code) AS name_en, status
        FROM workspace.departments
        WHERE tenant_id = $1
          AND (parent_id IS NULL OR parent_id = 0)
          AND code = ANY($2::text[])
        ORDER BY name_ar
      `, [tenantId, context.activation.activeModules]);
      const workspaceDepartments = deptRes.rows.map((d: any) => {
        const mgr = orgRoles.find((r: any) => r.org_role === 'dept_manager' && r.department_code === d.code);
        return {
          id: String(d.id), code: d.code || '', name_ar: d.name_ar || '',
          name_en: d.name_en || d.name_ar || '',
          dept_manager_employee_no: mgr?.employee_no ?? null,
          dept_manager_name:        mgr?.full_name   ?? null,
          is_active: d.status === 'active', source: 'workspace',
        };
      });
      const workspaceByCode = new Map(workspaceDepartments.map((department: any) => [department.code, department]));
      departments = departments.map((department: any) => ({
        ...department,
        ...(workspaceByCode.get(department.code) ?? {}),
        code: department.code,
        category: department.category,
        app_scope: department.app_scope,
        ui_icon: department.ui_icon,
        ui_color: department.ui_color,
        frontend_route: department.frontend_route,
        display_order: department.display_order,
      }));

      // Sections from admin_core.sections (primary source)
      const sectRes = await pool.query(`
        SELECT s.id::text AS id, s.section_code AS code,
          COALESCE(s.section_name_ar, s.section_name) AS name_ar,
          s.section_name AS name_en,
          s.department_id::text AS department_id, s.is_active
        FROM admin_core.sections s
        WHERE s.tenant_id = $1 AND s.is_active = true
        ORDER BY s.section_name_ar NULLS LAST
      `, [tenantId]);
      // Also legacy: workspace.departments with parent_id
      const subRes = await pool.query(`
        SELECT id::text, code, name_ar, parent_id::text AS department_id, status
        FROM workspace.departments WHERE tenant_id = $1 AND parent_id IS NOT NULL AND parent_id::text != '0'
        ORDER BY name_ar
      `, [tenantId]);

      const adminSections = sectRes.rows.map((s: any) => {
        const mgr = orgRoles.find((r: any) => r.org_role === 'section_manager' && r.section_id === s.id);
        return {
          id: s.id, code: s.code || '', name_ar: s.name_ar || '', name_en: s.name_en || s.name_ar || '',
          department_id: s.department_id, department_code: null,
          section_manager_employee_no: mgr?.employee_no ?? null, section_manager_name: mgr?.full_name ?? null,
          is_active: s.is_active ?? true, source: 'admin_core',
        };
      });
      const workspaceSections = subRes.rows.map((s: any) => {
        const mgr = orgRoles.find((r: any) => r.org_role === 'section_manager' && r.section_id === s.id);
        return {
          id: s.id, code: s.code || '', name_ar: s.name_ar || '', name_en: s.name_ar || '',
          department_id: s.department_id, department_code: null,
          section_manager_employee_no: mgr?.employee_no ?? null, section_manager_name: mgr?.full_name ?? null,
          is_active: s.status === 'active', source: 'workspace',
        };
      });
      // Add local JSON sections (created via org-structure page)
      const jsonSections = localSections
        .filter((s: any) => activeDepartmentCodes.includes(normalizeDepartmentCode(s.department_code) ?? ''))
        .map((s: any) => {
        const mgr = orgRoles.find((r: any) => r.org_role === 'section_manager' && r.section_id === s.id);
        return {
          id: s.id, code: s.code || '', name_ar: s.name_ar || '', name_en: s.name_en || s.name_ar || '',
          department_id: s.department_id, department_code: s.department_code || null,
          section_manager_employee_no: mgr?.employee_no ?? null, section_manager_name: mgr?.full_name ?? null,
          is_active: s.is_active ?? true, source: 'local',
        };
      });
      // Merge: prefer DB sources, add local ones not in DB
      const sectionCodes = new Set(sections.map((s: any) => s.code));
      const legacySections = [...adminSections, ...workspaceSections, ...jsonSections]
        .filter((s: any) => activeDepartmentCodes.includes(normalizeDepartmentCode(s.department_code) ?? ''));
      const uniqueLegacy = legacySections.filter((s: any) => {
        if (sectionCodes.has(s.code)) return false;
        sectionCodes.add(s.code);
        return true;
      });
      sections = [...sections, ...uniqueLegacy];

    } finally { await pool.end(); }
  } catch (err) {
    return NextResponse.json({ departments, sections, warning: 'DB unavailable' });
  }
  return NextResponse.json({ departments, sections });
}

export async function POST(req: NextRequest) {
  const auth = authorize(req, 'user.invite');
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const { name_ar, name_en, code } = body;
  if (!name_ar || !code) return NextResponse.json({ error: 'name_ar و code مطلوبان' }, { status: 400 });
  const officialCode = normalizeDepartmentCode(code);
  if (!officialCode) {
    return NextResponse.json({ error: 'رمز الإدارة غير موجود في الكتالوج المركزي' }, { status: 400 });
  }
  const officialDepartment = getOfficialDepartment(officialCode);

  try {
    const { Pool } = await import('pg');
    const pool = new Pool({ ...DB_CFG, max: 1, idleTimeoutMillis: 3000 });
    try {
      const existing = await pool.query(
        `SELECT id, code, name_ar
           FROM workspace.departments
          WHERE tenant_id = $1
            AND UPPER(code) = $2
            AND (parent_id IS NULL OR parent_id = 0)
          LIMIT 1`,
        [auth.tenantId, officialCode]
      );
      if (existing.rows.length) {
        return NextResponse.json({ error: 'الإدارة مفعلة مسبقاً داخل المؤسسة', department: existing.rows[0] }, { status: 409 });
      }

      const res = await pool.query(
        `INSERT INTO workspace.departments (name_ar, code, status, tenant_id)
         VALUES ($1, $2, 'active', $3) RETURNING id, code, name_ar`,
        [officialDepartment?.name_ar ?? name_ar, officialCode, auth.tenantId]
      );
      return NextResponse.json({ success: true, department: res.rows[0] });
    } finally { await pool.end(); }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
