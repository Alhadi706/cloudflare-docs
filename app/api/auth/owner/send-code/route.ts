import { NextRequest, NextResponse } from 'next/server';
import { generateOTP } from '@/lib/auth-tokens';
import { storeCode } from '@/lib/code-store';
import { sendEmail, buildLoginEmail } from '@/lib/email-service';
import { isPlatformOwnerEmail } from '@/lib/platform-owner';

function ownerCodeKey(email: string): string {
  return `owner-login:${email.toLowerCase().trim()}`;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = String(body?.email || '').toLowerCase().trim();
  if (!isPlatformOwnerEmail(email)) {
    return NextResponse.json({ detail: 'هذا البريد غير مخوّل للدخول كمالك' }, { status: 403 });
  }

  const code = generateOTP();
  storeCode(ownerCodeKey(email), code, 'مالك المنصة');
  const message = buildLoginEmail({ otp: code, email });
  const result = await sendEmail({ to: email, ...message });
  if (!result.sent) {
    return NextResponse.json({ detail: 'تعذر إرسال الرمز. إعداد خدمة البريد غير مكتمل.' }, { status: 503 });
  }

  return NextResponse.json({ success: true, message: 'تم إرسال رمز الدخول إلى بريدك' });
}