import { NextRequest, NextResponse } from 'next/server';
import { verifyCode } from '@/lib/code-store';
import { makeAuthToken } from '@/lib/auth-tokens';
import { isPlatformOwnerEmail } from '@/lib/platform-owner';

function ownerCodeKey(email: string): string {
  return `owner-login:${email.toLowerCase().trim()}`;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = String(body?.email || '').toLowerCase().trim();
  const code = String(body?.code || '').trim();
  if (!isPlatformOwnerEmail(email) || !code) {
    return NextResponse.json({ detail: 'البريد أو الرمز غير صحيح' }, { status: 400 });
  }

  const result = verifyCode(ownerCodeKey(email), code);
  if (result === 'expired') {
    return NextResponse.json({ detail: 'انتهت صلاحية الرمز. اطلب رمزاً جديداً.' }, { status: 401 });
  }
  if (result === 'max_attempts') {
    return NextResponse.json({ detail: 'تجاوزت عدد المحاولات. اطلب رمزاً جديداً.' }, { status: 429 });
  }
  if (result !== 'ok') {
    return NextResponse.json({ detail: 'رمز الدخول غير صحيح' }, { status: 401 });
  }

  const token = makeAuthToken(email, 'super_admin', {
    tenant_id: 'platform',
    tenant_code: 'PLATFORM',
    login_method: 'email-otp',
  });
  return NextResponse.json({ token, owner: { email, role: 'super_admin' } });
}