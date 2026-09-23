/**
 * client-auth-session.ts
 * Client-side helpers for reading/writing the auth session.
 * Called from LoginPanel, entry/page, and dashboard/layout.
 */

'use client';

type SessionData = {
  token?: string;
  email?: string;
  role?: string;
  department_code?: string;
  section_id?: string | null;
  tenant_id?: string | null;
  tenant_code?: string | null;
  app_scope?: string | null;
  [key: string]: unknown;
};

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
}

function setOrRemoveLocalStorage(key: string, value: unknown): void {
  if (typeof localStorage === 'undefined') return;
  if (typeof value === 'string' && value) {
    localStorage.setItem(key, value);
  } else {
    localStorage.removeItem(key);
  }
}

/**
 * syncClientAuthState — called after a successful login API response.
 * Stores token, role, dept, section, tenant info in cookies and localStorage.
 * Returns true on success, false on failure.
 */
export async function syncClientAuthState(data: SessionData): Promise<boolean> {
  try {
    const token = data.token as string | undefined;
    if (!token) return false;

    const sessionRes = await fetch('/api/auth/session', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ app_scope: data.app_scope ?? null }),
    });

    if (!sessionRes.ok) return false;
    const session = await sessionRes.json().catch(() => null) as SessionData | null;
    if (!session?.token) return false;

    if (typeof localStorage !== 'undefined') {
      const previousTenantId = localStorage.getItem('tenant_id') || localStorage.getItem('active_tenant_id');
      const nextTenantId = typeof session.tenant_id === 'string' ? session.tenant_id : '';

      if (previousTenantId && nextTenantId && previousTenantId !== nextTenantId) {
        localStorage.removeItem('erp-context');
        localStorage.removeItem('operational-context');
        localStorage.removeItem('workspace-user');
      }

      localStorage.setItem('auth_token', session.token as string);
      setOrRemoveLocalStorage('user_email', session.email);
      setOrRemoveLocalStorage('user_role', session.role);
      setOrRemoveLocalStorage('user_name', session.full_name);
      setOrRemoveLocalStorage('org_name', session.organization_name);
      setOrRemoveLocalStorage('dept_code', session.department_code);
      setOrRemoveLocalStorage('tenant_id', session.tenant_id);
      setOrRemoveLocalStorage('active_tenant_id', session.tenant_id);
      setOrRemoveLocalStorage('tenant_code', session.tenant_code);
      setOrRemoveLocalStorage('active_tenant_code', session.tenant_code);
      setOrRemoveLocalStorage('section_id', session.section_id);
      setOrRemoveLocalStorage('section_code', session.section_code);
      setOrRemoveLocalStorage('token_version', String(session.token_version ?? ''));
      setOrRemoveLocalStorage('auth_exp', String(session.exp ?? ''));
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * applyServerSession — called after change-password flow.
 * Applies a token + optional app_scope to session storage.
 * Returns true on success, false on failure.
 */
export async function applyServerSession(token: string, appScope?: string | null): Promise<boolean> {
  return syncClientAuthState({ token, app_scope: appScope ?? null });
}

/**
 * clearServerSession — called on logout.
 * Removes all auth cookies and localStorage entries.
 */
export async function clearServerSession(): Promise<void> {
  await fetch('/api/auth/session', { method: 'DELETE', credentials: 'same-origin' }).catch(() => null);

  // Delete cookies
  deleteCookie('auth_session');
  deleteCookie('user_role');
  deleteCookie('user_dept');
  deleteCookie('app_scope');
  deleteCookie('tenant_code');
  deleteCookie('tenant_id');
  deleteCookie('section_id');

  // Clear localStorage
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_email');
    localStorage.removeItem('user_role');
    localStorage.removeItem('dept_code');
    localStorage.removeItem('tenant_code');
    localStorage.removeItem('section_id');
    localStorage.removeItem('launch_app');
    localStorage.removeItem('needs_bootstrap');
  }
}
