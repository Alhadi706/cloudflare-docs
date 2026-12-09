/**
 * POST /api/auth/refresh-session
 * ──────────────────────────────────────────────────────────────────────────────
 * Refresh the current user's session with updated role, department_code, etc.
 * 
 * Use case: When a user is newly assigned to a department or role,
 * call this endpoint to update their session without requiring logout/login.
 * 
 * Returns: Updated session data with new role, department_code, home_route, etc.
 */
import { NextRequest, NextResponse } from 'next/server';
import { makeAuthToken, verifyAuthToken } from '@/lib/auth-tokens';
import { pgPool } from '@/lib/db-pg';
import { getHomeRoute } from '@/lib/rbac';
import type { UserRole, DepartmentCode } from '@/lib/user-store';

interface RefreshUserRow {
  id: string;
  email: string;
  role: string;
  status: string;
  full_name: string | null;
  must_change_password: boolean | null;
  tenant_id: string | null;
  tenant_code: string | null;
  organization_name: string | null;
  department_code: string | null;
  section_id: string | null;
  section_code: string | null;
  is_founder: boolean | null;
  onboarding_complete: boolean | null;
}

const SAFE_REFRESH_ERROR = 'الجلسة منتهية الصلاحية أو غير صالحة';

export async function POST(req: NextRequest) {
  // Get token from Authorization header
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : auth.trim();

  if (!token) {
    return NextResponse.json(
      { detail: 'غير مصرح — أرسل الرمز عبر Authorization header' },
      { status: 401 }
    );
  }

  // Verify token
  const decoded = verifyAuthToken(token);
  if (!decoded) {
    return NextResponse.json(
      { detail: 'الجلسة منتهية الصلاحية أو غير صالحة' },
      { status: 401 }
    );
  }

  const tenantId = typeof decoded.tenant_id === 'string' ? decoded.tenant_id : '';
  const tenantCode = typeof decoded.tenant_code === 'string' ? decoded.tenant_code.toLowerCase() : '';
  if (!tenantId || !tenantCode) {
    return NextResponse.json(
      { detail: SAFE_REFRESH_ERROR },
      { status: 401 }
    );
  }

  const tenantResult = await pgPool.query<{ id: string; code: string; status: string }>(
    'SELECT id, code, status FROM auth_tenants WHERE id = $1 AND LOWER(code) = $2 LIMIT 1',
    [tenantId, tenantCode],
  );
  if (tenantResult.rows[0]?.status !== 'active') {
    return NextResponse.json(
      { detail: SAFE_REFRESH_ERROR },
      { status: 401 }
    );
  }

  const userResult = await pgPool.query<RefreshUserRow>(
    `SELECT id, email, role, status, full_name, must_change_password,
            tenant_id, tenant_code, organization_name, department_code,
            section_id, section_code, is_founder, onboarding_complete
     FROM auth_users
     WHERE LOWER(email) = $1 AND tenant_id = $2
     LIMIT 1`,
    [decoded.email.toLowerCase(), tenantId],
  );
  const user = userResult.rows[0] ?? null;
  if (!user || user.status !== 'verified' || user.must_change_password) {
    return NextResponse.json(
      { detail: SAFE_REFRESH_ERROR },
      { status: 401 }
    );
  }

  const effectiveRole = user.role as UserRole;
  const effectiveDeptCode = user.department_code;
  const needsBootstrap =
    !user.onboarding_complete &&
    (user.role === 'founder' || user.role === 'admin' || !!user.is_founder);
  const homeRoute = getHomeRoute(
    effectiveRole,
    effectiveDeptCode as DepartmentCode | null
  );
  const newToken = makeAuthToken(user.email, user.role, {
    full_name:            user.full_name,
  // fixed conflict
    tenant_id:            user.tenant_id,
    tenant_code:          user.tenant_code,
    organization_name:    user.organization_name,
    department_code:      user.department_code,
    section_id:           user.section_id,
    section_code:         user.section_code,
    is_founder:           user.is_founder,
    must_change_password: false,
    needs_bootstrap:      needsBootstrap,
    login_method:         'credentials',
  });
  const claims = verifyAuthToken(token);

  return NextResponse.json({
    ok: true,
    token,
    email: user.email,
    full_name: user.full_name,
    role: effectiveRole,
    department_code: effectiveDeptCode,
    home_route: homeRoute,
    tenant_id: user.tenant_id,
    tenant_code: user.tenant_code,
    section_id: user.section_id,
    section_code: user.section_code,
    is_founder: !!user.is_founder,
    must_change_password: false,
    needs_bootstrap: needsBootstrap,
    token_version: claims?.token_version ?? null,
    exp: claims?.exp ?? null,
    message: 'الجلسة محدثة',
  });
}
