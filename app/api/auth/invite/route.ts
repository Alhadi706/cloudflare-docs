/**
 * POST /api/auth/invite
 * ──────────────────────────────────────────────────────────────────────────────
 * يتيح للمؤسس (founder) أو الأدمن (admin) دعوة مديري الإدارات والأقسام.
 * يُنشئ حساباً بـ username + رابط تفعيل محدود الصلاحية.
 *
 * الصلاحيات:
 *   founder → يستطيع دعوة: dept_manager, admin
 *   dept_manager → يستطيع دعوة: section_manager, supervisor, employee
 *   section_manager → يستطيع دعوة: supervisor, employee
 *
 * الناتج: { username, activation_link, email, role, department_code }
 */
import { NextRequest, NextResponse } from 'next/server';
import { authFindByEmail, authInviteUser, authListUsers } from '@/lib/auth-store-backend';
import { buildInvitationEmail, sendEmail } from '@/lib/email-service';
import { authorize } from '@/lib/authorize';
import { canInviteRole, atLeast } from '@/lib/rbac';
import { filterUsersForTrustedScope } from '@/lib/identity-user-scope';
import {
  type UserRole, type DepartmentCode,
} from '@/lib/user-store';

export async function POST(req: NextRequest) {
  const auth = authorize(req, 'user.invite');
  if (auth instanceof NextResponse) return auth;

  const inviterRole = auth.role as UserRole;

  // ── Body validation ─────────────────────────────────────────────────────
  let body: {
    full_name:       string;
    email:           string;
    role:            UserRole;
    department_code: DepartmentCode;
    section_id?:     string;
    job_title?:      string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ detail: 'بيانات غير صالحة' }, { status: 400 });
  }

  const { full_name, email, role, department_code, section_id, job_title } = body;

  if (!full_name || !email || !role || !department_code) {
    return NextResponse.json(
      { detail: 'حقول مطلوبة: full_name, email, role, department_code' },
      { status: 400 }
    );
  }

  // ── Check inviter can invite this role ──────────────────────────────────
  if (!canInviteRole(inviterRole, role)) {
    return NextResponse.json(
      { detail: `دورك (${inviterRole}) لا يستطيع دعوة (${role})` },
      { status: 403 }
    );
  }

  if (!atLeast(inviterRole, 'admin') && department_code !== auth.departmentCode) {
    return NextResponse.json({ detail: 'لا يمكنك دعوة مستخدم خارج إدارتك' }, { status: 403 });
  }

  // ── Check email not already registered ──────────────────────────────────
  if (await authFindByEmail(email)) {
    return NextResponse.json({ detail: 'البريد الإلكتروني مسجّل مسبقاً' }, { status: 409 });
  }

  // ── Get org name from inviter's user record ─────────────────────────────
  const inviterUser = await authFindByEmail(auth.email);
  const orgName     = inviterUser?.tenant_id === auth.tenantId ? inviterUser.organization_name : auth.tenantCode ?? 'المنظمة';

  // ── Create invited user ─────────────────────────────────────────────────
  const result = await authInviteUser({
    full_name,
    email,
    role,
    department_code,
    section_id,
    tenant_id: auth.tenantId,
    tenant_code: auth.tenantCode ?? undefined,
    invited_by:       auth.email,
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
    success:         true,
    username:        result.username,
    activation_link: activationLink,
    token_expires:   result.token_expires,
    email_sent:      emailResult.sent,
    ...(emailResult.warning ? { smtp_warning: emailResult.warning } : {}),
    email:           result.user.email,
    role:            result.user.role,
    department_code: result.user.department_code,
    message:         `تم إنشاء دعوة لـ ${full_name}. أرسل رابط التفعيل ليحدد المستخدم كلمة مروره.`,
  });
}

// ── GET /api/auth/invite — list invited users ───────────────────────────────

export async function GET(req: NextRequest) {
  const auth = authorize(req, 'user.directory.view');
  if (auth instanceof NextResponse) return auth;

  const all = await authListUsers();
  const filtered = filterUsersForTrustedScope(all, auth);

  return NextResponse.json({
    users: filtered.map(u => ({
      id:              u.id,
      full_name:       u.full_name,
      email:           u.email,
      role:            u.role,
      status:          u.status,
      department_code: u.department_code,
      section_id:      u.section_id,
      invited_by:      u.invited_by,
      username:        u.username,
      job_title:       u.job_title,
      is_founder:      u.is_founder,
      last_login:      u.last_login,
      created_at:      u.created_at,
    })),
  });
}
