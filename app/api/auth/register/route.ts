/**
 * POST /api/auth/register
 * ──────────────────────────────────────────────────────────────────────────────
 * FROZEN in PHASE 0 — Open registration disabled.
 *
 * Registration is frozen to enforce identity management through invitation only.
 * IT administrators will create users and send invitations (PHASE 2).
 * Self-registration will be re-evaluated in later phases if needed.
 *
 * Use /api/auth/invite (admin-only) instead.
 */

import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  return NextResponse.json(
    {
      detail: 'التسجيل الذاتي معطل في PHASE 0',
      code: 'registration_disabled',
      message: 'يتم إنشاء الحسابات من قبل مسؤولي الهوية فقط عبر نظام الدعوة',
      recommended_endpoint: '/api/auth/invite',
    },
    { status: 403 }
  );
}

