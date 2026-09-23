/**
 * GET  /api/dept/members        — list members in the caller's department
 * POST /api/dept/members        — invite a member inside the caller's department
 * GET  /api/dept/members?id=X   — get a specific member (must be same dept)
 */
import { NextRequest, NextResponse } from 'next/server';
import { type SovereignUser } from '@/lib/user-store';
import { authFindByEmail, authInviteUser, authListUsers } from '@/lib/auth-store-backend';
import { buildInvitationEmail, sendEmail } from '@/lib/email-service';
import { canInviteRole, atLeast }    from '@/lib/rbac';
import type { UserRole, DepartmentCode } from '@/lib/user-store';
import { authorize } from '@/lib/authorize';
import { filterUsersForTrustedScope } from '@/lib/identity-user-scope';

export { filterUsersForTrustedScope, isUserVisibleInTrustedScope } from '@/lib/identity-user-scope';

// ── Sanitise user record before returning to client ─────────────────────────
function sanitise(u: SovereignUser) {
  const { hashed_password, password_salt, activation_token, activation_otp, ...safe } = u;
  return safe;
}

// ── GET /api/dept/members ───────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const auth = authorize(req, 'user.directory.view');
  if (auth instanceof NextResponse) return auth;

  const allUsers = await authListUsers();
  const members = filterUsersForTrustedScope(allUsers, auth);
  const id = req.nextUrl.searchParams.get('id');

  if (id) {
    const user = members.find((candidate) => candidate.id === id);
    if (!user) return NextResponse.json({ detail: 'المستخدم غير موجود' }, { status: 404 });
    return NextResponse.json({ user: sanitise(user) });
  }

  return NextResponse.json({
    members: members.map(sanitise),
    total:   members.length,
    dept:    auth.departmentCode ?? 'all',
  });
}

// ── POST /api/dept/members ──────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const auth = authorize(req, 'user.invite');
  if (auth instanceof NextResponse) return auth;

  const callerRole = auth.role as UserRole;
  const callerDept = auth.departmentCode as DepartmentCode | null;

  // Only dept_manager and above can invite
  if (!atLeast(callerRole, 'dept_manager')) {
    return NextResponse.json({ detail: 'ليس لديك صلاحية دعوة أعضاء' }, { status: 403 });
  }

  let body: {
    full_name?: string;
    email?: string;
    role?: string;
    section_id?: string;
    job_title?: string;
    department_code?: string;
  };
  try { body = await req.json(); }
  catch { return NextResponse.json({ detail: 'بيانات غير صالحة' }, { status: 400 }); }

  const { full_name, email, role: targetRole, section_id, job_title, department_code } = body;

  if (!full_name || !email || !targetRole) {
    return NextResponse.json(
      { detail: 'الاسم والبريد والدور مطلوبة' },
      { status: 400 }
    );
  }

  // Validate the target role is invite-able by caller
  if (!canInviteRole(callerRole, targetRole as UserRole)) {
    return NextResponse.json(
      { detail: `لا يمكنك دعوة مستخدم بدور ${targetRole}` },
      { status: 403 }
    );
  }

  // Department: admin can specify any dept; dept_manager uses their own dept
  const finalDept = atLeast(callerRole, 'admin')
    ? (department_code ?? callerDept)
    : callerDept;

  if (!finalDept) {
    return NextResponse.json({ detail: 'يجب تحديد الإدارة' }, { status: 400 });
  }

  const existing = await authFindByEmail(email);
  if (existing) {
    return NextResponse.json({ detail: 'البريد الإلكتروني مسجّل مسبقاً' }, { status: 409 });
  }

  const callerUser = await authFindByEmail(auth.email);
  const orgName    = callerUser?.tenant_id === auth.tenantId ? callerUser.organization_name : auth.tenantCode ?? 'Unknown';

  const result = await authInviteUser({
    full_name,
    email: email.toLowerCase().trim(),
    role:            targetRole as UserRole,
    department_code: finalDept as DepartmentCode,
    section_id:      section_id,
    tenant_id:       auth.tenantId,
    tenant_code:     auth.tenantCode ?? undefined,
    invited_by:      auth.email,
    organization_name: orgName,
    job_title,
  });
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://dev.d-me.ly';
  const activationLink = `${baseUrl}/activate?token=${encodeURIComponent(result.activation_token)}`;
  const invitationEmail = buildInvitationEmail({ full_name, activationLink });
  const emailResult = await sendEmail({
    to: result.user.email,
    subject: invitationEmail.subject,
    html: invitationEmail.html,
    text: invitationEmail.text,
  });

  return NextResponse.json({
    username:        result.username,
    activation_link: activationLink,
    token_expires:   result.token_expires,
    email_sent:      emailResult.sent,
    ...(emailResult.warning ? { smtp_warning: emailResult.warning } : {}),
    email:           result.user.email,
    full_name:       result.user.full_name,
    role:            result.user.role,
    department_code: result.user.department_code,
  }, { status: 201 });
}
