/**
 * POST /api/auth/device-activate
 * ──────────────────────────────────────────────────────────────────────────────
 * FROZEN in PHASE 0 — Device activation disabled.
 *
 * Device-based authentication is frozen to adopt a unified identity model.
 * All authentication flows will use credential-based login (username/password).
 * Device activation may be re-evaluated in PHASE 4+ if needed.
 *
 * Use /api/auth/login-credentials or /api/auth/dev-quick-login instead.
 */

import { NextRequest, NextResponse } from 'next/server';

export async function POST(_req: NextRequest) {
  return NextResponse.json(
    {
      detail: 'تفعيل الجهاز معطل في PHASE 0',
      code: 'device_activation_disabled',
      message: 'يتم استخدام بيانات الدخول (رمز المؤسسة + البريد + كلمة المرور) لجميع عمليات الدخول',
      recommended_endpoint: '/api/auth/login-credentials',
    },
    { status: 403 }
  );
}

export async function GET(_req: NextRequest) {
  return NextResponse.json(
    {
      detail: 'تفعيل الجهاز معطل في PHASE 0',
      code: 'device_activation_disabled',
    },
    { status: 403 }
  );
}
