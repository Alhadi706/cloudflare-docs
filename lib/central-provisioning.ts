import type { DepartmentCode, UserRole } from '@/lib/user-store';

export interface ProvisionedCredential {
  full_name: string;
  role: UserRole;
  department_code: DepartmentCode;
  section_id?: string;
  section_name?: string;
  email: string;
  username: string;
  activation_link: string;
}

export interface ProvisionedDepartmentBundle {
  scope: string;
  department_code: DepartmentCode;
  department_name: string;
  app_download_key: string;
  manager?: ProvisionedCredential;
  sections: ProvisionedCredential[];
}

export interface TenantProvisioningPackage {
  generated_at: number;
  generated_by: string;
  tenant_code: string;
  organization_name: string;
  bundles: ProvisionedDepartmentBundle[];
}

interface DepartmentTemplate {
  scope: string;
  department_code: DepartmentCode;
  department_name: string;
  app_download_key: string;
  sections: string[];
}

const DEPARTMENT_TEMPLATES: DepartmentTemplate[] = [
  {
    scope: 'corrosion',
    department_code: 'CORR',
    department_name: 'إدارة التآكل',
    app_download_key: 'dsf-corrosion-windows-x64.zip',
    sections: [
      'قسم المراقبة الدورية والصيانة',
      'قسم الدعم الفني',
      'قسم المكونات الهندسية والطلاء',
    ],
  },
  {
    scope: 'maintenance',
    department_code: 'MAINT',
    department_name: 'إدارة الصيانة',
    app_download_key: 'dsf-maintenance-windows-x64.zip',
    sections: [
      'قسم تخطيط الصيانة',
      'قسم مراقبة الآبار',
      'قسم الدعم الفني',
      'قسم مراقبة التشغيل',
    ],
  },
  {
    scope: 'admin-affairs',
    department_code: 'HR',
    department_name: 'الشؤون الإدارية',
    app_download_key: 'dsf-admin-affairs-windows-x64.zip',
    sections: [
      'قسم شؤون المستخدمين',
      'قسم التدريب',
      'قسم البيانات والإحصاء',
      'قسم النظم والملاكات',
    ],
  },
  {
    scope: 'finance',
    department_code: 'FIN',
    department_name: 'الإدارة المالية',
    app_download_key: 'dsf-finance-windows-x64.zip',
    sections: [
      'قسم الميزانيات',
      'قسم النفقات والتخصيصات',
      'قسم المحاسبة',
      'قسم التقارير المالية',
    ],
  },
  {
    scope: 'materials',
    department_code: 'ASSET',
    department_name: 'إدارة المواد',
    app_download_key: 'dsf-materials-windows-x64.zip',
    sections: [
      'قسم سجل الأصول',
      'قسم المخزون',
      'قسم الأسطول والمركبات',
      'قسم المشتريات',
    ],
  },
  {
    scope: 'services',
    department_code: 'IT',
    department_name: 'الذكاء والخدمات',
    app_download_key: 'dsf-services-windows-x64.zip',
    sections: [
      'مركز الاستخبارات',
      'قسم متابعة المشاريع',
      'قسم التحليلات والتقارير',
      'قسم دعم الأنظمة',
    ],
  },
  {
    scope: 'remote-sensing',
    department_code: 'GIS',
    department_name: 'مركز الاستشعار عن بعد',
    app_download_key: 'dsf-remote-sensing-windows-x64.zip',
    sections: [
      'قسم التحليل المكاني',
      'قسم الاستخبارات الفضائية',
      'قسم مساحة العمل الهندسية',
      'قسم التحقق الحقلي',
    ],
  },
];

export async function provisionTenantCentralAccounts(input: {
  tenant_id: string;
  tenant_code: string;
  organization_name: string;
  invited_by: string;
}): Promise<TenantProvisioningPackage> {
  const bundles: ProvisionedDepartmentBundle[] = DEPARTMENT_TEMPLATES.map((template) => ({
      scope: template.scope,
      department_code: template.department_code,
      department_name: template.department_name,
      app_download_key: template.app_download_key,
      sections: [],
  }));

  return {
    generated_at: Date.now(),
    generated_by: input.invited_by,
    tenant_code: input.tenant_code,
    organization_name: input.organization_name,
    bundles,
  };
}