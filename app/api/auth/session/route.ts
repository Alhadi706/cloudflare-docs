import { NextRequest, NextResponse } from 'next/server';
import { verifyAuthToken } from '@/lib/auth-tokens';

const SESSION_MAX_AGE = 7 * 24 * 60 * 60;

function applySessionCookies(
  res: NextResponse,
  payload: { token: string; role: string; departmentCode?: string | null; sectionId?: string | null; tenantId?: string | null; tenantCode?: string | null; appScope?: string | null; exp?: number | null }
) {
  const secure = process.env.NODE_ENV === 'production';
  const maxAge = payload.exp ? Math.max(0, Math.floor((payload.exp - Date.now()) / 1000)) : SESSION_MAX_AGE;
  const base = {
    path: '/',
    sameSite: 'lax' as const,
    secure,
    httpOnly: true,
    maxAge,
  };

  res.cookies.set('auth_session', payload.token, base);
  res.cookies.set('user_role', payload.role || 'member', base);

  if (payload.departmentCode) {
    res.cookies.set('user_dept', payload.departmentCode, base);
  } else {
    res.cookies.delete('user_dept');
  }

  if (payload.tenantId) {
    res.cookies.set('tenant_id', payload.tenantId, base);
  } else {
    res.cookies.delete('tenant_id');
  }

  if (payload.tenantCode) {
    res.cookies.set('tenant_code', payload.tenantCode, base);
  } else {
    res.cookies.delete('tenant_code');
  }

  if (payload.appScope) {
    res.cookies.set('app_scope', payload.appScope, base);
  } else {
    res.cookies.delete('app_scope');
  }

  if (payload.sectionId) {
    res.cookies.set('section_id', payload.sectionId, base);
  } else {
    res.cookies.delete('section_id');
  }
}

export async function POST(req: NextRequest) {
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) {
    return NextResponse.json({ detail: 'missing_token' }, { status: 401 });
  }

  const claims = verifyAuthToken(token);
  if (!claims) {
    return NextResponse.json({ detail: 'invalid_token' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const appScope = typeof body?.app_scope === 'string' ? body.app_scope.trim() : '';

  const session = {
    ok: true,
    token,
    email: claims.email,
    role: String(claims.role || 'member'),
    full_name: typeof claims.full_name === 'string' ? claims.full_name : null,
    tenant_id: typeof claims.tenant_id === 'string' ? claims.tenant_id : null,
    tenant_code: typeof claims.tenant_code === 'string' ? claims.tenant_code : null,
    organization_name: typeof claims.organization_name === 'string' ? claims.organization_name : null,
    department_code: typeof claims.department_code === 'string' ? claims.department_code : null,
    section_id: typeof claims.section_id === 'string' ? claims.section_id : null,
    section_code: typeof claims.section_code === 'string' ? claims.section_code : null,
    token_version: claims.token_version,
    exp: claims.exp,
    app_scope: appScope || null,
  };

  const res = NextResponse.json(session);
  applySessionCookies(res, {
    token,
    role: session.role,
    departmentCode: session.department_code,
    sectionId: session.section_id,
    tenantId: session.tenant_id,
    tenantCode: session.tenant_code,
    appScope: appScope || null,
    exp: claims.exp,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  const secure = process.env.NODE_ENV === 'production';
  const base = { path: '/', sameSite: 'lax' as const, secure, httpOnly: true, maxAge: 0 };

  res.cookies.set('auth_session', '', base);
  res.cookies.set('user_role', '', base);
  res.cookies.set('user_dept', '', base);
  res.cookies.set('tenant_id', '', base);
  res.cookies.set('tenant_code', '', base);
  res.cookies.set('app_scope', '', base);
  res.cookies.set('section_id', '', base);
  return res;
}
