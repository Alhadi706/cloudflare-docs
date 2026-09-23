import { NextRequest, NextResponse } from 'next/server';
import { pgPool } from '@/lib/db-pg';
import { requirePlatformOwner } from '@/lib/platform-owner';

export async function GET(req: NextRequest) {
  const owner = requirePlatformOwner(req);
  if (owner instanceof Response) return owner;

  try {
    const { rows } = await pgPool.query(
      `SELECT t.id, t.code, t.name, t.status, t.created_at, t.first_admin_email,
              t.enabled_departments, COUNT(u.id)::int AS user_count
       FROM auth_tenants t
       LEFT JOIN auth_users u ON u.tenant_id = t.id
       GROUP BY t.id
       ORDER BY t.created_at DESC`
    );
    return NextResponse.json({ tenants: rows });
  } catch (error) {
    console.error('[owner-tenants GET]', error);
    return NextResponse.json({ detail: 'تعذر تحميل المؤسسات' }, { status: 500 });
  }
}