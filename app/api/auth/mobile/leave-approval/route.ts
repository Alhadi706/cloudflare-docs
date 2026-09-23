/**
 * /api/auth/mobile/leave-approval
 * GET  → طلبات إجازة الفريق المعلقة
 * POST → موافقة / رفض طلب إجازة
 */
import { NextRequest, NextResponse } from 'next/server';
import { authorize } from '@/lib/authorize';
import { deductLeaveDaysByType } from '@/lib/leave-balance-store';
import { appendMobileNotification } from '@/lib/mobile-notifications-store';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), '.data', 'mobile-field');
const REVIEWER_ROLES = [
  'dept_manager',
  'section_manager',
  'finance_manager',
  'finance_controller',
  'hr_manager',
  'admin_officer',
  'admin',
  'founder',
];

function leaveFile(tenantId: string) { return path.join(DATA_DIR, `leave_requests_${tenantId}.json`); }
function readLeaves(tenantId: string): any[] {
  try {
    const f = leaveFile(tenantId);
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
  } catch { return []; }
}
function writeLeaves(tenantId: string, data: any[]) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = leaveFile(tenantId) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, leaveFile(tenantId));
}

function resolveEmpNo(req: NextRequest): string {
  const h = (req.headers.get('x-verified-employee-no') ?? '').trim().toUpperCase();
  if (h) return h;
  return (req.headers.get('x-verified-email') ?? '').replace(/@.*$/, '').split('_').slice(1).join('_').toUpperCase();
}

const LEAVE_LABELS: Record<string, string> = {
  annual: 'سنوية', sick: 'مرضية', emergency: 'طارئة',
  unpaid: 'بدون راتب', bereavement: 'وفاة', study: 'دراسية',
};

function requiredStatusForReviewer(role: string, departmentCode: string): string {
  const r = String(role || '').toLowerCase();
  const dept = String(departmentCode || '').toUpperCase();

  if (r === 'section_manager') return 'pending_section_head_approval';
  if (r === 'dept_manager') return 'pending_dept_manager_approval';
  if (r === 'finance_manager' || r === 'finance_controller' || dept === 'FIN') return 'pending_finance_approval';
  if (r === 'hr_manager' || r === 'admin_officer' || dept === 'HR') return 'pending_hr_approval';
  return 'pending_hr_approval';
}

function nextStatusForApproval(currentStatus: string): { status: string; stage: string } {
  if (currentStatus === 'pending_section_head_approval') {
    return { status: 'pending_dept_manager_approval', stage: 'dept_manager' };
  }
  if (currentStatus === 'pending_dept_manager_approval') {
    return { status: 'pending_finance_approval', stage: 'finance_manager' };
  }
  if (currentStatus === 'pending_finance_approval') {
    return { status: 'pending_hr_approval', stage: 'hr' };
  }
  if (currentStatus === 'pending_hr_approval') {
    return { status: 'approved', stage: 'done' };
  }
  throw new Error('invalid_workflow_state');
}

export async function GET(req: NextRequest) {
  const auth = authorize(req, 'workorder.view');
  if (auth instanceof NextResponse) return auth;

  if (!REVIEWER_ROLES.includes(auth.role)) {
    return NextResponse.json({ detail: 'غير مصرح — للمدراء ورؤساء الأقسام فقط' }, { status: 403 });
  }

  const status = req.nextUrl.searchParams.get('status') || requiredStatusForReviewer(auth.role, auth.departmentCode || '');
  const leaves = readLeaves(auth.tenantId)
    .filter((r: any) => status === 'all' || r.status === status)
    .sort((a: any, b: any) => b.submitted_at.localeCompare(a.submitted_at))
    .slice(0, 50)
    .map((r: any) => ({
      ...r,
      leave_label: LEAVE_LABELS[r.leave_type] ?? r.leave_type,
      required_status: status,
    }));

  return NextResponse.json({ ok: true, leaves, total: leaves.length });
}

export async function POST(req: NextRequest) {
  const auth = authorize(req, 'workorder.view');
  if (auth instanceof NextResponse) return auth;

  if (!REVIEWER_ROLES.includes(auth.role)) {
    return NextResponse.json({ detail: 'غير مصرح' }, { status: 403 });
  }

  const body   = await req.json().catch(() => ({}));
  const id     = String(body.id || '').trim();
  const action = String(body.action || '').toLowerCase() as 'approve' | 'reject';
  const reason = String(body.reason || '').trim();
  const empNo  = resolveEmpNo(req);
  const requiredStatus = requiredStatusForReviewer(auth.role, auth.departmentCode || '');

  if (!id || !['approve', 'reject'].includes(action)) {
    return NextResponse.json({ detail: 'id و action (approve|reject) مطلوبان' }, { status: 400 });
  }

  const all = readLeaves(auth.tenantId);
  const idx = all.findIndex((r: any) => r.id === id);
  if (idx < 0) return NextResponse.json({ detail: 'الطلب غير موجود' }, { status: 404 });
  if (all[idx].status !== requiredStatus) {
    return NextResponse.json({ detail: 'هذا الطلب ليس في مرحلة موافقتك حالياً' }, { status: 409 });
  }

  const current = all[idx];
  const now = new Date().toISOString();

  if (action === 'reject') {
    all[idx] = {
      ...current,
      status: 'rejected',
      workflow_stage: 'done',
      reviewed_by: empNo,
      reviewed_at: now,
      rejection_reason: reason || 'تم الرفض',
    };
    writeLeaves(auth.tenantId, all);

    appendMobileNotification(auth.tenantId, {
      employee_no: current.employee_no,
      title: 'تم رفض طلب الإجازة',
      body: reason ? `سبب الرفض: ${reason}` : 'تم رفض الطلب من مسار الموافقات.',
      url: '/m?tab=info',
      type: 'workflow',
      urgency: 'high',
    });

    return NextResponse.json({ ok: true, leave: all[idx] });
  }

  const next = nextStatusForApproval(current.status);
  all[idx] = {
    ...current,
    status: next.status,
    workflow_stage: next.stage,
    reviewed_by: empNo,
    reviewed_at: now,
    rejection_reason: undefined,
  };

  if (next.status === 'approved') {
    try {
      deductLeaveDaysByType(auth.tenantId, current.employee_no, current.leave_type, Number(current.days || 0));
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'leave_balance_insufficient';
      if (message === 'leave_balance_insufficient') {
        return NextResponse.json({ detail: 'رصيد الإجازة غير كافٍ لاعتماد هذا الطلب' }, { status: 409 });
      }
      return NextResponse.json({ detail: 'تعذر خصم الرصيد عند الاعتماد النهائي' }, { status: 500 });
    }
  }

  writeLeaves(auth.tenantId, all);

  appendMobileNotification(auth.tenantId, {
    employee_no: current.employee_no,
    title: next.status === 'approved' ? 'تم اعتماد طلب الإجازة' : 'تحديث على طلب الإجازة',
    body:
      next.status === 'approved'
        ? `تم الاعتماد النهائي وخصم ${current.days} يوم من الرصيد.`
        : `تمت الموافقة وتحويل الطلب للمرحلة التالية (${next.status}).`,
    url: '/m?tab=info',
    type: 'workflow',
    urgency: 'normal',
  });

  return NextResponse.json({ ok: true, leave: all[idx] });
}
