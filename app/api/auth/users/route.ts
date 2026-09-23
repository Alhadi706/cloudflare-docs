import { NextRequest, NextResponse } from 'next/server';
import { generateActivationToken } from '@/lib/auth-tokens';
import { authFindByEmail, authListUsers, authUpdateUser } from '@/lib/auth-store-backend';
import { buildInvitationEmail, sendEmail } from '@/lib/email-service';
import { authorize } from '@/lib/authorize';
import { canManageUserInTrustedScope } from '@/lib/identity-user-scope';

export async function PATCH(req: NextRequest) {
  const auth = authorize(req, 'user.invite');
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const action = String(body.action || '').trim();
  const targetEmail = String(body.email || '').toLowerCase().trim();
  const targetId = String(body.user_id || '').trim();
  if (!targetEmail && !targetId) {
    return NextResponse.json({ detail: 'email أو user_id مطلوب' }, { status: 400 });
  }

  const target = targetEmail
    ? await authFindByEmail(targetEmail)
    : (await authListUsers()).find((user) => user.id === targetId);
  if (!target) return NextResponse.json({ detail: 'المستخدم غير موجود' }, { status: 404 });
  if (!canManageUserInTrustedScope(auth, target)) {
    return NextResponse.json({ detail: 'لا تملك صلاحية إدارة هذا المستخدم' }, { status: 403 });
  }

  if (action === 'suspend' || action === 'activate') {
    const status = action === 'suspend' ? 'suspended' : 'verified';
    const updated = await authUpdateUser(target.email, { status });
    return NextResponse.json({ success: true, user: updated ? { id: updated.id, email: updated.email, status: updated.status } : null });
  }

  if (action === 'resend_invitation') {
    if (target.status === 'verified') {
      return NextResponse.json({ detail: 'الحساب مفعّل مسبقاً' }, { status: 400 });
    }
    const now = Date.now();
    const token = generateActivationToken(target.email, target.id);
    const tokenExpires = now + 24 * 60 * 60 * 1000;
    await authUpdateUser(target.email, {
      status: 'invited',
      activation_token: token,
      token_expires: tokenExpires,
      resend_count: (target.resend_count || 0) + 1,
      last_resend: now,
    });

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://dev.d-me.ly';
    const activationLink = `${baseUrl}/activate?token=${encodeURIComponent(token)}`;
    const invitationEmail = buildInvitationEmail({ full_name: target.full_name, activationLink });
    const emailResult = await sendEmail({
      to: target.email,
      subject: invitationEmail.subject,
      html: invitationEmail.html,
      text: invitationEmail.text,
    });

    return NextResponse.json({
      success: true,
      activation_link: activationLink,
      token_expires: tokenExpires,
      email_sent: emailResult.sent,
      ...(emailResult.warning ? { smtp_warning: emailResult.warning } : {}),
    });
  }

  return NextResponse.json({ detail: 'action غير مدعوم' }, { status: 400 });
}