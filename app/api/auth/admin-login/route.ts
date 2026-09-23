import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  await req.json().catch(() => ({}));
  return NextResponse.json(
    {
      detail: 'تم تجميد مسار دخول الأدمن القديم. استخدم الدخول الموحد برمز المؤسسة.',
      code: 'legacy_admin_login_frozen',
      recommended_endpoint: '/api/auth/login-credentials',
    },
    { status: 410 },
  );
}
