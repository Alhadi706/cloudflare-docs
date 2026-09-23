import { NextRequest, NextResponse } from 'next/server';
import { pgPool } from '@/lib/db-pg';
import { requirePlatformOwner } from '@/lib/platform-owner';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const owner = requirePlatformOwner(req);
  if (owner instanceof Response) return owner;

  const body = await req.json().catch(() => ({}));
  const status = body?.status;
  if (status !== 'active' && status !== 'suspended') {
    return NextResponse.json({ detail: 'حالة المؤسسة غير صالحة' }, { status: 400 });
  }

  try {
    const { rows } = await pgPool.query(
      `UPDATE auth_tenants SET status = $1 WHERE id = $2
       RETURNING id, code, name, status`,
      [status, params.id]
    );
    if (!rows.length) return NextResponse.json({ detail: 'المؤسسة غير موجودة' }, { status: 404 });
    return NextResponse.json({ tenant: rows[0] });
  } catch (error) {
    console.error('[owner-tenant PATCH]', error);
    return NextResponse.json({ detail: 'تعذر تحديث المؤسسة' }, { status: 500 });
  }
}